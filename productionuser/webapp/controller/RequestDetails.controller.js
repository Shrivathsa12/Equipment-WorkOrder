
sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageBox",
    "sap/ui/core/format/DateFormat"
], function (Controller, JSONModel, MessageBox, DateFormat) {
    "use strict";

    return Controller.extend("productionuser.controller.RequestDetails", {

        onInit: function () {
            this._sRequestId = null;

            this.getView().setModel(new JSONModel({
                requestNumber: "-",
                status: "",
                priority: "-",
                priorityState: "None",
                equipmentCode: "-",
                equipmentName: "-",
                locationName: "-",
                symptom: "-",
                description: "-",
                category: "-",
                requestedPriority: "-",
                safetyImpact: "-",
                productionImpact: "-",
                reportedBy: "-",
                reportedAtText: "-",
                workOrderNumber: "-",
                documents: [],
                timeline: []
            }), "details");

            this._oRoute = this.getOwnerComponent()
                .getRouter()
                .getRoute("RouteRequestDetails");

            this._oRoute.attachPatternMatched(
                this._onRequestMatched,
                this
            );
        },

        _onRequestMatched: function (oEvent) {
            this._sRequestId = oEvent.getParameter("arguments").requestId;

            if (!this._sRequestId) {
                MessageBox.error("Request ID is missing.");
                return;
            }

            this._loadRequest(this._sRequestId);
        },


        _loadRequest: function (sRequestId) {
            var oModel = this.getOwnerComponent().getModel();

            if (!oModel) {
                MessageBox.error("OData V4 model is not initialized.");
                return;
            }

            var oBinding = oModel.bindContext(
                "/MaintenanceRequests(" + sRequestId + ")",
                null,
                {
                    $expand: "equipment($select=equipmentCode,equipmentName;$expand=location),location,workOrder,documents"
                }
            );

            this.getView().setBusy(true);

            oBinding.requestObject().then(function (oRequest) {

                var pWorkOrder;

                if (oRequest.workOrder && oRequest.workOrder.ID) {
                    pWorkOrder = Promise.resolve(oRequest.workOrder);
                } else if (oRequest.workOrder_ID) {
                    var oWorkOrderBinding = oModel.bindContext(
                        "/WorkOrders(" + oRequest.workOrder_ID + ")"
                    );

                    pWorkOrder = oWorkOrderBinding.requestObject().finally(function () {
                        oWorkOrderBinding.destroy();
                    });
                } else {
                    pWorkOrder = Promise.resolve({});
                }

                return pWorkOrder.then(function (oWorkOrder) {

                    var oEquipment = oRequest.equipment || {};
                    var oLocation = oRequest.location || oEquipment.location || {};

                    var aDocuments = Array.isArray(oRequest.documents)
                        ? oRequest.documents
                        : [];

                    var sServiceUrl = oModel.getServiceUrl();

                    if (sServiceUrl.charAt(sServiceUrl.length - 1) !== "/") {
                        sServiceUrl += "/";
                    }

                    var aFormattedDocuments = aDocuments.map(function (oDocument) {
                        var sMimeType = oDocument.mimeType || "";

                        return {
                            ID: oDocument.ID,
                            fileName: oDocument.fileName || "Document",
                            documentType: oDocument.documentType || "Attachment",
                            mimeType: sMimeType,
                            contentUrl: sServiceUrl +
                                "MaintenanceDocuments(" + oDocument.ID + ")/content",
                            isImage: sMimeType.toLowerCase().indexOf("image/") === 0,
                            hasContent: !!oDocument.ID
                        };
                    });

                    var sReportedDate = this._formatDate(oRequest.reportedAt);

                    this.getView().getModel("details").setData({
                        requestNumber: oRequest.requestNumber || "-",
                        status: oRequest.status || "",
                        priority: oRequest.priority || "-",
                        priorityState: this._getPriorityState(oRequest.priority),

                        equipmentCode: oEquipment.equipmentCode || "-",
                        equipmentName: oEquipment.equipmentName || "-",
                        locationName: oLocation.locationName || "-",

                        symptom: oRequest.symptom || "-",
                        description: oRequest.description || "-",
                        category: oRequest.category || "-",
                        requestedPriority: oRequest.requestedPriority || "-",
                        safetyImpact: oRequest.safetyImpact || "-",
                        productionImpact: oRequest.productionImpact || "-",

                        reportedBy: oRequest.reportedBy || "-",
                        reportedAtText: sReportedDate,

                        workOrderNumber: oWorkOrder.orderNumber || "-",
                        workOrder: oWorkOrder,

                        documents: aFormattedDocuments,
                        timeline: this._buildTimeline(
                            oRequest.status,
                            sReportedDate
                        )
                    });

                }.bind(this));

            }.bind(this)).catch(function (oError) {
                MessageBox.error(
                    oError.message || "Unable to load request details."
                );
            }).finally(function () {
                this.getView().setBusy(false);
                oBinding.destroy();
            }.bind(this));
        },


        _buildTimeline: function (sStatus, sReportedDate) {
            var aTimeline = [
                {
                    key: "Submitted",
                    title: "Request Submitted",
                    description: "Maintenance breakdown request was submitted.",
                    icon: "sap-icon://create",
                    iconColor: "#107E3E"
                },
                {
                    key: "UnderReview",
                    title: "Under Review",
                    description: "Maintenance Planner is reviewing the request.",
                    icon: "sap-icon://search",
                    iconColor: "#107E3E"
                },
                {
                    key: "Converted",
                    title: "Converted to Work Order",
                    description: "The request was converted into a work order.",
                    icon: "sap-icon://task",
                    iconColor: "#107E3E"
                },
                {
                    key: "Rejected",
                    title: "Request Rejected",
                    description: "The maintenance request was rejected.",
                    icon: "sap-icon://decline",
                    iconColor: "#BB0000"
                }
            ];

            var iCurrentIndex = -1;

            switch (sStatus) {
                case "Submitted":
                    iCurrentIndex = 0;
                    break;

                case "UnderReview":
                    iCurrentIndex = 1;
                    break;

                case "Converted":
                    iCurrentIndex = 2;
                    break;

                case "Rejected":
                    iCurrentIndex = 3;
                    break;
            }

            return aTimeline.map(function (oStep, iIndex) {
                var bCompleted = iCurrentIndex >= 0 &&
                    iIndex < iCurrentIndex;

                var bCurrent = iIndex === iCurrentIndex;

                var bPending = iCurrentIndex >= 0 &&
                    iIndex > iCurrentIndex;

                var sStageText = "Pending";
                var sState = "None";
                var sIconColor = "#89919A";

                if (bCompleted) {
                    sStageText = "Completed";
                    sState = "Success";
                    sIconColor = "#107E3E";
                } else if (bCurrent) {
                    sStageText = "Current Status";
                    sState = sStatus === "Rejected" ? "Error" : "Information";
                    sIconColor = sStatus === "Rejected" ? "#BB0000" : "#0A6ED1";
                }

                if (oStep.key === "Submitted") {
                    oStep.dateText = "Reported on: " + sReportedDate;
                } else {
                    oStep.dateText = "Status change date not available";
                }

                if (bPending) {
                    oStep.description = "This stage has not been reached yet.";
                }

                if (sStatus === "Rejected" && oStep.key === "Converted") {
                    oStep.description = "This stage was not reached because the request was rejected.";
                }

                if (sStatus === "Converted" && oStep.key === "Rejected") {
                    oStep.description = "This stage was not reached because the request was converted.";
                }

                return {
                    title: oStep.title,
                    description: oStep.description,
                    icon: oStep.icon,
                    iconColor: sIconColor,
                    stageText: sStageText,
                    state: sState,
                    dateText: oStep.dateText,
                    showConnector: iIndex !== aTimeline.length - 1
                };
            });
        },

        _getPriorityState: function (sPriority) {
            switch (sPriority) {
                case "Critical":
                    return "Error";
                case "High":
                    return "Warning";
                case "Medium":
                    return "Information";
                case "Low":
                    return "Success";
                default:
                    return "None";
            }
        },

        _formatDate: function (vDate) {
            if (!vDate) {
                return "-";
            }

            var oDate = new Date(vDate);

            if (isNaN(oDate.getTime())) {
                return "-";
            }

            return DateFormat.getDateTimeInstance({
                pattern: "dd MMM yyyy, hh:mm a"
            }).format(oDate);
        },

        onRefresh: function () {
            if (this._sRequestId) {
                this._loadRequest(this._sRequestId);
            }
        },

        onNavBack: function () {
            this.getOwnerComponent()
                .getRouter()
                .navTo("RouteMyRequests");
        },

        onExit: function () {
            if (this._oRoute) {
                this._oRoute.detachPatternMatched(
                    this._onRequestMatched,
                    this
                );
            }
        }

    });
});
