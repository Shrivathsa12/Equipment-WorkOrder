
sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageBox",
    "sap/m/MessageToast",
    "sap/ui/core/format/DateFormat"
], function (Controller, JSONModel, MessageBox, MessageToast, DateFormat) {
    "use strict";

    return Controller.extend("productionuser.controller.MyRequests", {

        onInit: function () {
            this._aAllRequests = [];

            this.getView().setModel(
                new JSONModel({
                    items: [],
                    count: 0
                }),
                "requests"
            );

            this._loadRequests();
        },

        _loadRequests: function () {
            var oModel = this.getOwnerComponent().getModel();

            if (!oModel) {
                MessageBox.error("OData V4 model is not initialized.");
                return;
            }

            var oListBinding = oModel.bindList(
                "/MaintenanceRequests",
                null,
                null,
                null,
                {
                    $select: "ID,requestNumber,symptom,priority,status,reportedAt",
                    $expand: "equipment($select=equipmentCode,equipmentName)"
                }
            );

            this.getView().setBusy(true);

            oListBinding.requestContexts(0, 1000).then(function (aContexts) {

                this._aAllRequests = aContexts.map(function (oContext) {
                    var oRequest = oContext.getObject();
                    var oEquipment = oRequest.equipment || {};

                    return {
                        ID: oRequest.ID,
                        requestNumber: oRequest.requestNumber || "",
                        equipmentCode: oEquipment.equipmentCode || "-",
                        equipmentName: oEquipment.equipmentName || "",
                        symptom: oRequest.symptom || "",
                        priority: oRequest.priority || "-",
                        priorityState: this._getPriorityState(oRequest.priority),
                        status: oRequest.status || "",
                        statusText: this._getStatusText(oRequest.status),
                        statusState: this._getStatusState(oRequest.status),
                        reportedAt: oRequest.reportedAt,
                        reportedAtText: this._formatDate(oRequest.reportedAt)
                    };
                }.bind(this));

                this._aAllRequests.sort(function (a, b) {
                    return new Date(b.reportedAt) - new Date(a.reportedAt);
                });

                this._applyFilters();

                this.getView().setBusy(false);
                oListBinding.destroy();

            }.bind(this)).catch(function (oError) {
                this.getView().setBusy(false);
                oListBinding.destroy();

                MessageBox.error(
                    oError.message || "Unable to load maintenance requests."
                );
            }.bind(this));
        },

        _applyFilters: function () {
            var oRequestsModel = this.getView().getModel("requests");

            var sSearch = this.byId("requestSearchField")
                .getValue()
                .toLowerCase()
                .trim();

            var sStatus = this.byId("statusFilter").getSelectedKey();

            var aFilteredRequests = this._aAllRequests.filter(function (oRequest) {

                var bSearchMatch = !sSearch ||
                    oRequest.requestNumber.toLowerCase().includes(sSearch) ||
                    oRequest.symptom.toLowerCase().includes(sSearch) ||
                    oRequest.equipmentCode.toLowerCase().includes(sSearch) ||
                    oRequest.equipmentName.toLowerCase().includes(sSearch);

                var bStatusMatch = sStatus === "All" ||
                    oRequest.status === sStatus;

                return bSearchMatch && bStatusMatch;

            });

            oRequestsModel.setProperty("/items", aFilteredRequests);
            oRequestsModel.setProperty("/count", aFilteredRequests.length);
        },

        onSearch: function () {
            this._applyFilters();
        },

        onStatusChange: function () {
            this._applyFilters();
        },

        onRequestPress: function (oEvent) {
            var oContext = oEvent.getSource().getBindingContext("requests");

            if (!oContext) {
                MessageBox.error("Unable to get selected request.");
                return;
            }

            var sRequestId = oContext.getProperty("ID");

            if (!sRequestId) {
                MessageBox.error("Request UUID is missing.");
                return;
            }

            this.getOwnerComponent().getRouter().navTo(
                "RouteRequestDetails",
                {
                    requestId: sRequestId
                }
            );
        },

        onRefresh: function () {
            this._loadRequests();
            MessageToast.show("Refreshing requests");
        },

        onNavBack: function () {
            this.getOwnerComponent()
                .getRouter()
                .navTo("RouteProductionUser");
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

        _getStatusText: function (sStatus) {
            switch (sStatus) {
                case "UnderReview":
                    return "Under Review";
                default:
                    return sStatus || "-";
            }
        },

        _getStatusState: function (sStatus) {
            switch (sStatus) {
                case "Submitted":
                    return "Information";
                case "UnderReview":
                    return "Warning";
                case "Converted":
                    return "Success";
                case "Rejected":
                    return "Error";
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

            return DateFormat.getDateInstance({
                pattern: "dd MMM yyyy"
            }).format(oDate);
        }

    });
});
