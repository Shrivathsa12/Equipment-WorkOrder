
sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageToast",
    "sap/m/MessageBox",
    "sap/ui/core/Fragment",
    "maintanceplanner/model/formatter"
], function (Controller, JSONModel, MessageToast, MessageBox, Fragment, formatter) {
    "use strict";

    return Controller.extend("maintanceplanner.controller.MaintenanceRequests", {

        formatter: formatter,

        onInit: function () {
            var oRequestsModel = new JSONModel({
                items: [],
                allItems: [],
                selectedCount: 0,
                filters: {
                    search: "",
                    requestNumber: "",
                    equipment: "",
                    symptom: "",
                    priority: "All",
                    status: "All",
                    reportedBy: "",
                    reportedAt: ""
                }
            });

            var oRequestInfoModel = new JSONModel({
                items: [],
                pendingAction: "",
                dialogTitle: "",
                actionButtonText: "",
                selectionText: ""
            });

            var oConvertModel = new JSONModel({
                requestIds: [],
                requestNumbers: [],
                requestNumber: "",
                symptom: "",
                orderType: "Corrective",
                category: "",
                estimatedCost: "0",
                plannedStartDate: null,
                plannedEndDate: null,

                operations: [
                    {
                        sequence: 1,
                        operationName: "",
                        plannedHours: "1",
                        isMandatory: true
                    }
                ],

                totalPlannedHours: 1
            });

            var oCategoryOptionsModel = new JSONModel([
                { key: "Mechanical", text: "Mechanical" },
                { key: "Electrical", text: "Electrical" },
                { key: "Instrumentation", text: "Instrumentation" },
                { key: "Other", text: "Other" }
            ]);

            var oAssessmentModel = new JSONModel({
                ID: "",
                requestNumber: "",
                equipmentCode: "",
                equipmentName: "",
                criticality: "Medium",
                category: "Mechanical",
                safetyImpact: "None",
                productionImpact: "None",
                priority: "Low",
                priorityScore: 0,
                symptom: ""
            });

            this.getView().setModel(oRequestsModel, "requests");
            this.getView().setModel(oRequestInfoModel, "requestInfo");
            this.getView().setModel(oConvertModel, "convert");
            this.getView().setModel(oCategoryOptionsModel, "categoryOptions");
            this.getView().setModel(oAssessmentModel, "assessment");

            this._loadRequests();
        },

        _loadRequests: function () {
            var oModel = this.getOwnerComponent().getModel();

            var oListBinding = oModel.bindList(
                "/MaintenanceRequests",
                undefined,
                undefined,
                undefined,
                {
                    $select: [
                        "ID",
                        "requestNumber",
                        "symptom",
                        "description",
                        "priority",
                        "priorityScore",
                        "status",
                        "reportedBy",
                        "reportedAt",
                        "category",
                        "safetyImpact",
                        "productionImpact"
                    ].join(","),
                    $expand: [
                        "equipment($select=equipmentCode,equipmentName,criticality)",
                        "documents($select=ID,fileName,mimeType,documentType,fileSize)"
                    ].join(",")
                }
            );

            var that = this;

            oListBinding.requestContexts(0, 1000)
                .then(function (aContexts) {
                    var aRequests = aContexts.map(function (oContext) {
                        return oContext.getObject();
                    });

                    that._processRequests(aRequests);
                })
                .catch(function (oError) {
                    MessageBox.error(
                        "Unable to load maintenance requests."
                    );

                    console.error("Maintenance Requests Error:", oError);
                });
        },

        _processRequests: function (aRequests) {
            var oModel = this.getOwnerComponent().getModel();
            var sServiceUrl = oModel.getServiceUrl();

            var aItems = aRequests.map(function (oRequest) {
                var oEquipment = oRequest.equipment || {};

                var aDocuments = (oRequest.documents || []).map(function (oDocument) {
                    var sMimeType = oDocument.mimeType || "";
                    var bIsImage = sMimeType.indexOf("image/") === 0;

                    return {
                        ID: oDocument.ID,
                        fileName: oDocument.fileName || "Attachment",
                        mimeType: sMimeType,
                        documentType: oDocument.documentType || "",
                        fileSize: oDocument.fileSize || 0,
                        isImage: bIsImage,
                        contentUrl: oDocument.ID
                            ? sServiceUrl +
                            "MaintenanceDocuments(" +
                            oDocument.ID +
                            ")/content"
                            : ""
                    };
                });

                return {
                    ID: oRequest.ID,
                    requestNumber: oRequest.requestNumber || "-",
                    equipmentCode: oEquipment.equipmentCode || "-",
                    equipmentName: oEquipment.equipmentName || "-",
                    criticality: oEquipment.criticality || "Medium",
                    symptom: oRequest.symptom || "-",
                    description: oRequest.description || "",
                    priority: oRequest.priority || "-",
                    priorityScore: Number(oRequest.priorityScore || 0),
                    status: oRequest.status || "",
                    reportedBy: oRequest.reportedBy || "-",
                    reportedAt: oRequest.reportedAt || null,
                    category: oRequest.category || "",
                    safetyImpact: oRequest.safetyImpact || "None",
                    productionImpact: oRequest.productionImpact || "None",
                    documents: aDocuments
                };
            });

            aItems.sort(function (a, b) {
                return new Date(b.reportedAt || 0) -
                    new Date(a.reportedAt || 0);
            });

            var oRequestsModel = this.getView().getModel("requests");

            oRequestsModel.setProperty("/allItems", aItems);

            this._applyFilters();
        },

        _applyFilters: function () {
            var oRequestsModel = this.getView().getModel("requests");
            var aItems = oRequestsModel.getProperty("/allItems") || [];
            var oFilters = oRequestsModel.getProperty("/filters") || {};

            var sSearch = (oFilters.search || "").toLowerCase();

            var aFilteredItems = aItems.filter(function (oItem) {
                var sReportedAt = oItem.reportedAt
                    ? new Date(oItem.reportedAt).toLocaleString()
                    : "";

                var sSearchContent = [
                    oItem.requestNumber,
                    oItem.equipmentCode,
                    oItem.equipmentName,
                    oItem.symptom,
                    oItem.reportedBy
                ].join(" ").toLowerCase();

                return (!sSearch || sSearchContent.includes(sSearch)) &&
                    (oFilters.priority === "All" ||
                        oItem.priority === oFilters.priority) &&
                    (oFilters.status === "All" ||
                        oItem.status === oFilters.status) &&
                    (!oFilters.requestNumber ||
                        (oItem.requestNumber || "").toLowerCase().includes(oFilters.requestNumber)) &&
                    (!oFilters.equipment ||
                        ((oItem.equipmentCode || "") + " " +
                            (oItem.equipmentName || "")).toLowerCase().includes(oFilters.equipment)) &&
                    (!oFilters.symptom ||
                        (oItem.symptom || "").toLowerCase().includes(oFilters.symptom)) &&
                    (!oFilters.reportedBy ||
                        (oItem.reportedBy || "").toLowerCase().includes(oFilters.reportedBy)) &&
                    (!oFilters.reportedAt ||
                        sReportedAt.toLowerCase().includes(oFilters.reportedAt));
            });

            oRequestsModel.setProperty("/items", aFilteredItems);
        },

        onFilterChange: function (oEvent) {
            var oSource = oEvent.getSource();
            var sControlId = oSource.getId();

            var oRequestsModel = this.getView().getModel("requests");
            var oFilters = oRequestsModel.getProperty("/filters");

            if (sControlId.indexOf("maintenanceRequestsStatusFilter") !== -1) {
                oFilters.status = oSource.getSelectedKey();
            }

            if (sControlId.indexOf("maintenanceRequestsPriorityFilter") !== -1) {
                oFilters.priority = oSource.getSelectedKey();
            }

            oRequestsModel.setProperty("/filters", oFilters);

            this._clearRequestSelection();
            this._applyFilters();
        },

        onSearch: function (oEvent) {
            var oRequestsModel = this.getView().getModel("requests");
            var oFilters = oRequestsModel.getProperty("/filters");

            var sSearch = oEvent.getParameter("newValue");

            if (sSearch === undefined) {
                sSearch = oEvent.getParameter("query");
            }

            if (sSearch === undefined) {
                sSearch = oEvent.getSource().getValue();
            }

            oFilters.search = (sSearch || "").trim().toLowerCase();

            oRequestsModel.setProperty("/filters", oFilters);

            this._clearRequestSelection();
            this._applyFilters();
        },

        onClearFilters: function () {
            var oRequestsModel = this.getView().getModel("requests");

            oRequestsModel.setProperty("/filters", {
                search: "",
                requestNumber: "",
                equipment: "",
                symptom: "",
                priority: "All",
                status: "All",
                reportedBy: "",
                reportedAt: ""
            });

            this.byId("maintenanceRequestsSearchField").setValue();

            this.byId("maintenanceRequestsStatusFilter")
                .setSelectedKey("All");

            this.byId("maintenanceRequestsPriorityFilter")
                .setSelectedKey("All");

            this._clearRequestSelection();
            this._applyFilters();

            MessageToast.show("Filters cleared");
        },

        onColumnFilterChange: function (oEvent) {
            var oSource = oEvent.getSource();
            var sControlId = oSource.getId();
            var oRequestsModel = this.getView().getModel("requests");
            var oFilters = oRequestsModel.getProperty("/filters");

            var mFilterControls = {
                maintenanceRequestsNumberFilter: "requestNumber",
                maintenanceRequestsEquipmentFilter: "equipment",
                maintenanceRequestsIssueFilter: "symptom",
                maintenanceRequestsReportedByFilter: "reportedBy",
                maintenanceRequestsReportedOnFilter: "reportedAt"
            };

            var sFilterName = Object.keys(mFilterControls).filter(function (sId) {
                return sControlId.indexOf(sId) !== -1;
            })[0];

            if (sFilterName) {
                oFilters[mFilterControls[sFilterName]] =
                    oSource.getValue().trim().toLowerCase();

            } else if (sControlId.indexOf("maintenanceRequestsStatusFilter") !== -1) {
                oFilters.status = oSource.getSelectedKey();

            } else if (sControlId.indexOf("maintenanceRequestsPriorityFilter") !== -1) {
                oFilters.priority = oSource.getSelectedKey();
            }

            oRequestsModel.setProperty("/filters", oFilters);

            this._clearRequestSelection();
            this._applyFilters();
        },

        onClearColumnFilters: function () {
            var oRequestsModel = this.getView().getModel("requests");

            var oFilters = {
                requestNumber: "",
                equipment: "",
                symptom: "",
                priority: "All",
                status: "All",
                reportedBy: "",
                reportedAt: ""
            };

            oRequestsModel.setProperty("/filters", oFilters);

            [
                "maintenanceRequestsNumberFilter",
                "maintenanceRequestsEquipmentFilter",
                "maintenanceRequestsIssueFilter",
                "maintenanceRequestsReportedByFilter",
                "maintenanceRequestsReportedOnFilter"
            ].forEach(function (sId) {
                this.byId(sId).setValue("");
            }, this);

            this.byId("maintenanceRequestsPriorityFilter")
                .setSelectedKey("All");

            this.byId("maintenanceRequestsStatusFilter")
                .setSelectedKey("All");

            this._clearRequestSelection();
            this._applyFilters();
        },

        onRefresh: function () {
            this._clearRequestSelection();
            this._loadRequests();

            MessageToast.show("Refreshing maintenance requests");
        },

        onOpenDashboard: function () {
            this.getOwnerComponent()
                .getRouter()
                .navTo("RoutePlannerDashboard");
        },

        onOpenRequests: function () {
            this.getOwnerComponent()
                .getRouter()
                .navTo("RouteMaintenanceRequests");
        },

        onOpenWorkOrders: function () {
            this.getOwnerComponent()
                .getRouter()
                .navTo("RouteWorkOrder");
        },

        _getSelectedRequest: function (oEvent) {
            var oContext = oEvent.getSource().getBindingContext("requests");

            return oContext ? oContext.getObject() : null;
        },

        onRequestSelectionChange: function () {
            var oSelectedItem = this.byId(
                "maintenanceRequestsTable"
            ).getSelectedItem();

            this.getView()
                .getModel("requests")
                .setProperty("/selectedCount", oSelectedItem ? 1 : 0);
        },

        _getSelectedRequests: function () {
            var oSelectedItem = this.byId(
                "maintenanceRequestsTable"
            ).getSelectedItem();

            if (!oSelectedItem) {
                return [];
            }

            var oContext = oSelectedItem.getBindingContext("requests");

            return oContext ? [oContext.getObject()] : [];
        },

        _clearRequestSelection: function () {
            this.byId("maintenanceRequestsTable")
                .removeSelections(true);

            this.getView()
                .getModel("requests")
                .setProperty("/selectedCount", 0);
        },

        _openRequestInfoDialog: function (aRequests, sAction) {
            var oConfig = {
                convert: {
                    title: "Review Requests Before Conversion",
                    button: "Continue to Convert"
                },
                reject: {
                    title: "Review Requests Before Rejection",
                    button: "Confirm Reject"
                }
            };

            var oActionConfig = oConfig[sAction];

            this.getView()
                .getModel("requestInfo")
                .setData({
                    items: aRequests,
                    pendingAction: sAction,
                    dialogTitle: oActionConfig.title,
                    actionButtonText: oActionConfig.button,
                    selectionText: aRequests.length +
                        " request(s) selected"
                });

            this.byId("maintenanceRequestInfoDialog").open();
        },

        _calculateAssessmentPriority: function () {
            var oModel = this.getView().getModel("assessment");
            var oData = oModel.getData();

            var mCriticalityPoints = {
                Low: 10,
                Medium: 20,
                High: 30,
                Critical: 40
            };

            var mImpactPoints = {
                None: 0,
                Low: 10,
                Medium: 20,
                High: 30
            };

            var iScore =
                (mCriticalityPoints[oData.criticality] !== undefined
                    ? mCriticalityPoints[oData.criticality]
                    : 20) +
                (mImpactPoints[oData.safetyImpact] !== undefined
                    ? mImpactPoints[oData.safetyImpact]
                    : 0) +
                (mImpactPoints[oData.productionImpact] !== undefined
                    ? mImpactPoints[oData.productionImpact]
                    : 0);

            var sPriority = iScore >= 80 ? "Critical" :
                iScore >= 60 ? "High" :
                    iScore >= 40 ? "Medium" : "Low";

            oModel.setProperty("/priorityScore", iScore);
            oModel.setProperty("/priority", sPriority);
        },

        onAssessmentValueChange: function () {
            this._calculateAssessmentPriority();
        },

        onStartReview: function (oEvent) {
            var oContext = oEvent.getSource().getBindingContext("requests");
            var oRequest = oContext ? oContext.getObject() : null;

            if (!oRequest) {
                MessageToast.show("Unable to retrieve maintenance request.");
                return;
            }

            if (oRequest.status !== "Submitted" &&
                oRequest.status !== "UnderReview") {
                MessageToast.show(
                    "Only Submitted or Under Review requests can be assessed."
                );
                return;
            }

            this.getView().getModel("assessment").setData({
                ID: oRequest.ID,
                requestNumber: oRequest.requestNumber,
                equipmentCode: oRequest.equipmentCode,
                equipmentName: oRequest.equipmentName,
                criticality: oRequest.criticality || "Medium",
                category: oRequest.category || "Mechanical",
                safetyImpact: oRequest.safetyImpact || "None",
                productionImpact: oRequest.productionImpact || "None",
                priority: oRequest.priority || "Low",
                priorityScore: oRequest.priorityScore || 0,
                symptom: oRequest.symptom
            });

            this._calculateAssessmentPriority();

            var that = this;

            if (!this._oAssessmentDialog) {
                Fragment.load({
                    id: this.getView().getId(),
                    name: "maintanceplanner.fragments.MaintenanceRequestAssessment",
                    controller: this
                }).then(function (oDialog) {
                    that._oAssessmentDialog = oDialog;
                    that.getView().addDependent(oDialog);
                    oDialog.open();
                }).catch(function (oError) {
                    MessageBox.error("Unable to open assessment dialog.");
                    console.error(oError);
                });
            } else {
                this._oAssessmentDialog.open();
            }
        },

        onCloseAssessmentDialog: function () {
            if (this._oAssessmentDialog) {
                this._oAssessmentDialog.close();
            }
        },

        onSaveAssessment: function () {
            var oAssessmentModel = this.getView().getModel("assessment");
            var oData = oAssessmentModel.getData();

            if (!oData.ID) {
                MessageBox.warning("Maintenance request ID is missing.");
                return;
            }

            if (!oData.category ||
                !oData.safetyImpact ||
                !oData.productionImpact) {
                MessageBox.warning("Please complete all assessment fields.");
                return;
            }

            var oModel = this.getOwnerComponent().getModel();
            var oContextBinding = oModel.bindContext(
                "/MaintenanceRequests(" + oData.ID + ")"
            );

            var that = this;

            oContextBinding.requestObject()
                .then(function () {
                    var oContext = oContextBinding.getBoundContext();

                    oContext.setProperty("category", oData.category);
                    oContext.setProperty("safetyImpact", oData.safetyImpact);
                    oContext.setProperty("productionImpact", oData.productionImpact);
                    oContext.setProperty("status", "UnderReview");

                    return oModel.submitBatch("$auto");
                })
                .then(function () {
                    that._oAssessmentDialog.close();

                    MessageToast.show(
                        "Request assessed successfully. Priority: " +
                        oData.priority
                    );

                    that._clearRequestSelection();
                    that._loadRequests();
                })
                .catch(function (oError) {
                    MessageBox.error(
                        "Unable to save assessment: " +
                        (oError.message || "Unknown error")
                    );

                    console.error("Assessment Save Error:", oError);
                });
        },

        onCloseRequestDialog: function () {
            this.byId("maintenanceRequestInfoDialog").close();
        },

        onConfirmRequestAction: function () {
            var oData = this.getView()
                .getModel("requestInfo")
                .getData();

            var aRequests = oData.items || [];

            if (!aRequests.length) {
                MessageBox.warning(
                    "No maintenance requests selected."
                );
                return;
            }

            if (oData.pendingAction === "reject") {
                this._confirmBulkReject(aRequests);

            } else if (oData.pendingAction === "convert") {
                this._continueBulkConvert(aRequests);
            }
        },

        _getEligibleRequests: function (aRequests) {
            var aEligibleRequests = aRequests.filter(function (oRequest) {
                return oRequest.status === "Submitted" ||
                    oRequest.status === "UnderReview";
            });

            if (aEligibleRequests.length !== aRequests.length) {
                MessageBox.warning(
                    "Only Submitted and Under Review requests " +
                    "can be processed. Please adjust your selection."
                );

                return null;
            }

            return aEligibleRequests;
        },

        onBulkConvert: function () {
            var aRequests = this._getSelectedRequests();

            if (!aRequests.length) {
                MessageToast.show(
                    "Please select a maintenance request."
                );
                return;
            }

            var aEligibleRequests = this._getEligibleRequests(aRequests);

            if (!aEligibleRequests) {
                return;
            }

            this._openRequestInfoDialog(aEligibleRequests, "convert");
        },

        _continueBulkConvert: function (aRequests) {
            var oFirstRequest = aRequests[0];

            var oConvertModel = this.getView().getModel("convert");

            oConvertModel.setData({
                requestIds: aRequests.map(function (oRequest) {
                    return oRequest.ID;
                }),

                requestNumbers: aRequests.map(function (oRequest) {
                    return oRequest.requestNumber;
                }),

                requestNumber: oFirstRequest.requestNumber,
                symptom: oFirstRequest.symptom,
                orderType: "Corrective",
                category: oFirstRequest.category || "",
                estimatedCost: "0",
                plannedStartDate: null,
                plannedEndDate: null,

                operations: [
                    {
                        sequence: 1,
                        operationName: "",
                        plannedHours: "1",
                        isMandatory: true
                    }
                ],

                totalPlannedHours: 1
            });

            this.byId("maintenanceRequestInfoDialog").close();
            this.byId("maintenanceRequestConvertDialog").open();
        },

        onBulkReject: function () {
            var aRequests = this._getSelectedRequests();

            if (!aRequests.length) {
                MessageToast.show(
                    "Please select a maintenance request."
                );
                return;
            }

            var aEligibleRequests = this._getEligibleRequests(aRequests);

            if (!aEligibleRequests) {
                return;
            }

            this._openRequestInfoDialog(aEligibleRequests, "reject");
        },

        _confirmBulkReject: function (aRequests) {
            var that = this;

            var sRequestNumbers = aRequests.map(function (oRequest) {
                return oRequest.requestNumber;
            }).join(", ");

            MessageBox.confirm(
                "Are you sure you want to reject this request?\n\n" +
                sRequestNumbers,
                {
                    title: "Confirm Request Rejection",

                    actions: [
                        MessageBox.Action.REJECT,
                        MessageBox.Action.CANCEL
                    ],

                    emphasizedAction: MessageBox.Action.REJECT,

                    onClose: function (sAction) {
                        if (sAction === MessageBox.Action.REJECT) {
                            that.byId("maintenanceRequestInfoDialog").close();

                            var aIds = aRequests.map(function (oRequest) {
                                return oRequest.ID;
                            });

                            that._updateRequestsStatus(
                                aIds,
                                "Rejected",
                                "Maintenance request rejected"
                            );
                        }
                    }
                }
            );
        },

        _updateRequestsStatus: function (
            aRequestIds,
            sStatus,
            sSuccessMessage
        ) {
            var oModel = this.getOwnerComponent().getModel();
            var that = this;

            var aUpdates = aRequestIds.map(function (sRequestId) {
                var oContext = oModel.bindContext(
                    "/MaintenanceRequests(" + sRequestId + ")"
                );

                return oContext.requestObject().then(function () {
                    return oContext.getBoundContext()
                        .setProperty("status", sStatus);
                });
            });

            Promise.all(aUpdates)
                .then(function () {
                    return oModel.submitBatch("$auto");
                })
                .then(function () {
                    MessageToast.show(sSuccessMessage);

                    that._clearRequestSelection();
                    that._loadRequests();
                })
                .catch(function (oError) {
                    MessageBox.error(
                        "Unable to update maintenance request: " +
                        (oError.message || "Unknown error")
                    );

                    console.error("Request Status Update Error:", oError);
                });
        },

        onCloseConvertDialog: function () {
            this.byId("maintenanceRequestConvertDialog").close();
        },
        _updateOperationSummary: function () {
            var oConvertModel = this.getView().getModel("convert");
            var aOperations = oConvertModel.getProperty("/operations") || [];

            var fTotalHours = 0;

            aOperations.forEach(function (oOperation, index) {
                oOperation.sequence = index + 1;

                var fHours = Number(oOperation.plannedHours);

                if (isFinite(fHours) && fHours > 0) {
                    fTotalHours += fHours;
                }
            });

            oConvertModel.setProperty("/operations", aOperations);
            oConvertModel.setProperty(
                "/totalPlannedHours",
                Number(fTotalHours.toFixed(2))
            );
        },

        onAddOperation: function () {
            var oConvertModel = this.getView().getModel("convert");
            var aOperations = oConvertModel.getProperty("/operations") || [];

            aOperations.push({
                sequence: aOperations.length + 1,
                operationName: "",
                plannedHours: "1",
                isMandatory: true
            });

            oConvertModel.setProperty("/operations", aOperations);
            this._updateOperationSummary();
        },

        onRemoveOperation: function (oEvent) {
            var oContext = oEvent.getSource().getBindingContext("convert");

            if (!oContext) {
                return;
            }

            var sPath = oContext.getPath();
            var iIndex = Number(sPath.split("/").pop());

            var oConvertModel = this.getView().getModel("convert");
            var aOperations = oConvertModel.getProperty("/operations") || [];

            if (iIndex < 0 || iIndex >= aOperations.length) {
                return;
            }

            aOperations.splice(iIndex, 1);

            oConvertModel.setProperty("/operations", aOperations);
            this._updateOperationSummary();
        },

        onOperationHoursChange: function () {
            this._updateOperationSummary();
        },


        onConvertToWorkOrder: function () {
            var oConvertModel = this.getView().getModel("convert");
            var oData = oConvertModel.getData();

            if (!oData.requestIds || !oData.requestIds.length) {
                MessageBox.error("No maintenance request selected.");
                return;
            }

            if (!oData.category || !oData.category.trim()) {
                MessageBox.warning("Please select a category.");
                return;
            }

            if (
                oData.estimatedCost === "" ||
                oData.estimatedCost === null ||
                oData.estimatedCost === undefined
            ) {
                MessageBox.warning("Please enter the estimated cost.");
                return;
            }

            var sEstimatedCost = String(oData.estimatedCost).trim();
            var fEstimatedCost = Number(sEstimatedCost);

            if (
                !isFinite(fEstimatedCost) ||
                fEstimatedCost < 0 ||
                !/^\d+(\.\d{1,2})?$/.test(sEstimatedCost)
            ) {
                MessageBox.warning(
                    "Enter a valid estimated cost with up to 2 decimal places."
                );
                return;
            }

            if (!oData.plannedStartDate || !oData.plannedEndDate) {
                MessageBox.warning(
                    "Please select planned start and end dates."
                );
                return;
            }

            var oStartDate = new Date(oData.plannedStartDate);
            var oEndDate = new Date(oData.plannedEndDate);

            if (
                isNaN(oStartDate.getTime()) ||
                isNaN(oEndDate.getTime())
            ) {
                MessageBox.warning("Please enter valid planned dates.");
                return;
            }

            if (oEndDate <= oStartDate) {
                MessageBox.warning(
                    "Planned end date must be after planned start date."
                );
                return;
            }

            var aOperations = [];
            var aOperationInputs = oData.operations || [];

            for (var i = 0; i < aOperationInputs.length; i++) {
                var oOperation = aOperationInputs[i];

                var sOperationName = (
                    oOperation.operationName || ""
                ).trim();

                if (!sOperationName) {
                    MessageBox.warning(
                        "Please enter an operation name for Operation " +
                        (i + 1) + "."
                    );
                    return;
                }

                var fHours = Number(oOperation.plannedHours);

                if (
                    oOperation.plannedHours === "" ||
                    !isFinite(fHours) ||
                    fHours <= 0
                ) {
                    MessageBox.warning(
                        "Enter valid planned hours for Operation " +
                        (i + 1) + "."
                    );
                    return;
                }

                aOperations.push({
                    operationName: sOperationName,
                    plannedHours: fHours,
                    isMandatory: true
                });
            }

            if (!aOperations.length) {
                MessageBox.warning(
                    "Please add at least one work order operation."
                );
                return;
            }

            var oModel = this.getOwnerComponent().getModel();
            var that = this;
            var aResults = [];

            var pConversion = oData.requestIds.reduce(function (
                pPrevious,
                sRequestId
            ) {
                return pPrevious.then(function () {
                    var oAction = oModel.bindContext(
                        "/convertToWorkOrder(...)"
                    );

                    oAction.setParameter("RequestID", sRequestId);
                    oAction.setParameter("orderType", oData.orderType);
                    oAction.setParameter("category", oData.category.trim());
                    oAction.setParameter(
                        "plannedStartDate",
                        oStartDate.toISOString()
                    );
                    oAction.setParameter(
                        "plannedEndDate",
                        oEndDate.toISOString()
                    );
                    oAction.setParameter("estimatedCost", fEstimatedCost);
                    oAction.setParameter("operations", aOperations);

                    return oAction.execute()
                        .then(function () {
                            return oAction.getBoundContext().requestObject();
                        })
                        .then(function (oResult) {
                            aResults.push({
                                requestId: sRequestId,
                                result: oResult
                            });
                        });
                });
            }, Promise.resolve());

            pConversion
                .then(function () {
                    that.byId("maintenanceRequestConvertDialog").close();

                    that._clearRequestSelection();

                    MessageBox.success(
                        aResults.length +
                        " Work Order(s) created successfully.",
                        {
                            title: "Conversion Completed"
                        }
                    );

                    that._loadRequests();
                })
                .catch(function (oError) {
                    MessageBox.error(
                        "Conversion stopped after " +
                        aResults.length +
                        " successful request(s).\n\n" +
                        (oError.message || "Unknown error")
                    );

                    console.error("Convert to Work Order Error:", oError);

                    that._loadRequests();
                });
        }

    });
});
