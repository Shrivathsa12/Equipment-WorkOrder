
sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageBox",
    "maintanceplanner/model/formatter"
], function (Controller, JSONModel, MessageBox, formatter) {
    "use strict";

    return Controller.extend("maintanceplanner.controller.MaintenanceControlCenter", {

        formatter: formatter,

        onInit: function () {
            var oModel = new JSONModel({
                plans: [],
                preventiveOrders: [],
                equipmentHistory: [],
                downtimeSummary: [],
                busy: false
            });

            this.getView().setModel(oModel, "maintenanceControl");
            this._loadData();
        },

        onRefresh: function () {
            this._loadData();
        },

        onNavBack: function () {
            this.getOwnerComponent().getRouter().navTo("RoutePlannerDashboard");
        },


        _loadData: function () {
            var oViewModel = this.getView().getModel("maintenanceControl");
            var oDataModel = this.getOwnerComponent().getModel();

            if (!oDataModel) {
                MessageBox.error("OData model is not configured in manifest.json.");
                return;
            }

            oViewModel.setProperty("/busy", true);

            Promise.all([
                this._loadMaintenancePlans(oDataModel),
                this._loadPreventiveOrders(oDataModel),
                this._loadEquipmentHistory(oDataModel),
                this._loadDowntimeSummary(oDataModel)
            ]).then(function (aResults) {
                oViewModel.setProperty("/plans", aResults[0]);
                oViewModel.setProperty("/preventiveOrders", aResults[1]);
                oViewModel.setProperty("/equipmentHistory", aResults[2]);
                oViewModel.setProperty("/downtimeSummary", aResults[3]);
            }).catch(function (oError) {
                MessageBox.error(
                    "Failed to load Maintenance Control Center data: " +
                    (oError.message || oError)
                );
            }).finally(function () {
                oViewModel.setProperty("/busy", false);
            });
        },


        _loadMaintenancePlans: function (oDataModel) {
            var oBinding = oDataModel.bindList(
                "/MaintenancePlans",
                null,
                null,
                null,
                {
                    $expand: "equipment"
                }
            );

            return oBinding.requestContexts(0, 1000).then(function (aContexts) {
                return aContexts.map(function (oContext) {
                    var oPlan = oContext.getObject();
                    var oStatus = this._getDueStatus(oPlan);

                    oPlan.dueStatusText = oStatus.text;
                    oPlan.dueStatusState = oStatus.state;

                    return oPlan;
                }.bind(this));
            }.bind(this));
        },

        _loadPreventiveOrders: function (oDataModel) {
            var oBinding = oDataModel.bindList(
                "/WorkOrders",
                null,
                null,
                null,
                {
                    $filter: "orderType eq 'Preventive'",
                    $expand: "equipment"
                }
            );

            return oBinding.requestContexts(0, 1000).then(function (aContexts) {
                return aContexts.map(function (oContext) {
                    return oContext.getObject();
                });
            });
        },

        _loadEquipmentHistory: function (oDataModel) {
            var oBinding = oDataModel.bindList("/EquipmentHistory");

            return oBinding.requestContexts(0, 1000).then(function (aContexts) {
                return aContexts.map(function (oContext) {
                    return oContext.getObject();
                });
            });
        },

        _loadDowntimeSummary: function (oDataModel) {
            var oBinding = oDataModel.bindList(
                "/DowntimeEvents",
                null,
                null,
                null,
                {
                    $expand: "equipment"
                }
            );

            return oBinding.requestContexts(0, 1000).then(function (aContexts) {
                var mSummary = {};

                aContexts.forEach(function (oContext) {
                    var oEvent = oContext.getObject();
                    var oEquipment = oEvent.equipment || {};
                    var sEquipmentID = oEvent.equipment_ID;

                    if (!mSummary[sEquipmentID]) {
                        mSummary[sEquipmentID] = {
                            equipmentName: oEquipment.equipmentName || "Unknown",
                            equipmentCode: oEquipment.equipmentCode || "-",
                            events: 0,
                            totalMinutes: 0,
                            openEvents: 0
                        };
                    }

                    mSummary[sEquipmentID].events++;

                    mSummary[sEquipmentID].totalMinutes +=
                        Number(oEvent.durationMinutes || 0);

                    if (!oEvent.endTime) {
                        mSummary[sEquipmentID].openEvents++;
                    }
                });

                return Object.keys(mSummary).map(function (sID) {
                    return mSummary[sID];
                });
            });
        },

        _getDueStatus: function (oPlan) {
            if (!oPlan.isActive) {
                return {
                    text: "Inactive",
                    state: "None"
                };
            }

            if (oPlan.triggerType === "Calendar") {
                return this._getCalendarDueStatus(oPlan);
            }

            if (oPlan.triggerType === "Meter") {
                return this._getMeterDueStatus(oPlan);
            }

            return {
                text: "Unknown",
                state: "None"
            };
        },

        _getCalendarDueStatus: function (oPlan) {
            if (!oPlan.nextDueDate) {
                return {
                    text: "Not Scheduled",
                    state: "None"
                };
            }

            var dToday = new Date();
            dToday.setHours(0, 0, 0, 0);

            var dDueDate = new Date(oPlan.nextDueDate);
            dDueDate.setHours(0, 0, 0, 0);

            var iDays = Math.ceil(
                (dDueDate.getTime() - dToday.getTime()) /
                (1000 * 60 * 60 * 24)
            );

            if (iDays < 0) {
                return {
                    text: "Overdue",
                    state: "Error"
                };
            }

            if (iDays === 0) {
                return {
                    text: "Due Today",
                    state: "Warning"
                };
            }

            if (iDays <= Number(oPlan.leadDays || 0)) {
                return {
                    text: "Due Soon",
                    state: "Warning"
                };
            }

            return {
                text: "Upcoming",
                state: "Success"
            };
        },

        _getMeterDueStatus: function (oPlan) {
            var oEquipment = oPlan.equipment || {};
            var nNextDueReading = Number(oPlan.nextDueReading);
            var nCurrentReading = Number(oEquipment.currentReading);

            if (
                oPlan.nextDueReading === null ||
                oPlan.nextDueReading === undefined ||
                oEquipment.currentReading === null ||
                oEquipment.currentReading === undefined
            ) {
                return {
                    text: "Reading Unavailable",
                    state: "None"
                };
            }

            if (nCurrentReading > nNextDueReading) {
                return {
                    text: "Overdue",
                    state: "Error"
                };
            }

            if (nCurrentReading === nNextDueReading) {
                return {
                    text: "Due",
                    state: "Warning"
                };
            }

            return {
                text: "Upcoming",
                state: "Success"
            };
        }

    });
});
