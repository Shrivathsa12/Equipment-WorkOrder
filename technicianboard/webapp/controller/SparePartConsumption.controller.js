
sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageBox",
    "sap/m/MessageToast"
], function (Controller, JSONModel, MessageBox, MessageToast) {
    "use strict";

    return Controller.extend("technicianboard.controller.SparePartConsumption", {

        onInit: function () {
            this.getView().setModel(new JSONModel({
                technicianName: "",
                technicianID: "",
                technicianUserId: "",
                workOrders: [],
                operations: [],
                spareParts: [],
                history: [],
                selectedWorkOrder: "",
                selectedOperation: "",
                selectedSparePart: "",
                quantity: "",
                availableStock: ""
            }), "consumption");

            this._loadData();
        },

        _getList: async function (sPath, mParameters) {
            var oModel = this.getOwnerComponent().getModel();
            var oBinding = oModel.bindList(
                sPath,
                undefined,
                undefined,
                undefined,
                mParameters || {}
            );

            try {
                var aContexts = await oBinding.requestContexts(0, 1000);

                return aContexts.map(function (oContext) {
                    return oContext.getObject();
                });
            } finally {
                oBinding.destroy();
            }
        },

        _loadData: async function () {
            var oView = this.getView();
            var oData = oView.getModel("consumption");

            oView.setBusy(true);

            try {
                var aResults = await Promise.all([
                    this._getList("/TechnicianAssignments", {
                        $expand: {
                            technician: {
                                $select: [
                                    "ID",
                                    "userId",
                                    "name",
                                    "email",
                                    "isActive"
                                ]
                            },
                            workOrder: {
                                $select: [
                                    "ID",
                                    "orderNumber",
                                    "title",
                                    "status"
                                ],
                                $expand: {
                                    operations: {
                                        $select: [
                                            "ID",
                                            "sequenceNumber",
                                            "operationName",
                                            "status"
                                        ]
                                    }
                                }
                            }
                        }
                    }),

                    this._getList("/SpareParts", {
                        $select: [
                            "ID",
                            "partNumber",
                            "partName",
                            "unitOfMeasure",
                            "stockQuantity",
                            "standardCost"
                        ]
                    })
                ]);

                var aAssignments = aResults[0];

                if (!aAssignments.length) {
                    throw new Error(
                        "No technician assignments found for the logged-in user."
                    );
                }

                var oTechnicianAssignment = aAssignments.find(function (oAssignment) {
                    return oAssignment.technician &&
                        oAssignment.technician.isActive;
                });

                if (!oTechnicianAssignment) {
                    throw new Error(
                        "Your active technician profile was not found."
                    );
                }

                var oTechnician = oTechnicianAssignment.technician;

                oData.setProperty("/technicianID", oTechnician.ID);
                oData.setProperty("/technicianUserId", oTechnician.email);
                oData.setProperty("/technicianName", oTechnician.name);

                var aWorkOrders = aAssignments
                    .map(function (oAssignment) {
                        return oAssignment.workOrder;
                    })
                    .filter(function (oWorkOrder) {
                        return oWorkOrder &&
                            oWorkOrder.status === "Completed";

                    });

                var aUniqueWorkOrders = Array.from(
                    new Map(aWorkOrders.map(function (oOrder) {
                        return [oOrder.ID, oOrder];
                    })).values()
                );

                oData.setProperty("/workOrders", aUniqueWorkOrders);
                oData.setProperty("/spareParts", aResults[1]);

                await this._loadHistory();

            } catch (oError) {
                console.error(
                    "Failed to load spare part consumption data:",
                    oError
                );

                MessageBox.error(
                    oError.message ||
                    "Unable to load spare part consumption data."
                );
            } finally {
                oView.setBusy(false);
            }
        },

        onWorkOrderChange: function (oEvent) {
            var sWorkOrderId = oEvent.getSource().getSelectedKey();
            var oData = this.getView().getModel("consumption");
            var aWorkOrders = oData.getProperty("/workOrders") || [];

            var oWorkOrder = aWorkOrders.find(function (oItem) {
                return oItem.ID === sWorkOrderId;
            });

            var aOperations = oWorkOrder && oWorkOrder.operations
                ? oWorkOrder.operations.filter(function (oOperation) {
                    return oOperation.status === "Completed";
                })
                : [];

            oData.setProperty("/operations", aOperations);
            oData.setProperty("/selectedOperation", "");
        },

        onSparePartChange: function (oEvent) {
            var sSparePartId = oEvent.getSource().getSelectedKey();
            var oData = this.getView().getModel("consumption");

            var aSpareParts = oData.getProperty("/spareParts") || [];

            var oSparePart = aSpareParts.find(function (oItem) {
                return oItem.ID === sSparePartId;
            });

            oData.setProperty(
                "/availableStock",
                oSparePart ? String(oSparePart.stockQuantity) : ""
            );
        },

        onConsumePart: async function () {
            var oView = this.getView();
            var oData = oView.getModel("consumption");
            var oValues = oData.getData();

            var fQuantity = Number(oValues.quantity);

            if (!oValues.selectedWorkOrder ||
                !oValues.selectedOperation ||
                !oValues.selectedSparePart ||
                !oValues.technicianID ||
                !Number.isFinite(fQuantity) ||
                fQuantity <= 0) {

                MessageBox.warning(
                    "Please select the work order, operation, spare part and enter a valid quantity."
                );
                return;
            }

            var oSparePart = oValues.spareParts.find(function (oItem) {
                return oItem.ID === oValues.selectedSparePart;
            });

            if (!oSparePart ||
                fQuantity > Number(oSparePart.stockQuantity)) {

                MessageBox.warning(
                    "Consumption quantity exceeds available stock."
                );
                return;
            }

            oView.setBusy(true);

            try {
                var oModel = this.getOwnerComponent().getModel();
                var oAction = oModel.bindContext("/consumePart(...)");

                oAction.setParameter(
                    "WorkOrderID",
                    oValues.selectedWorkOrder
                );

                oAction.setParameter(
                    "OperationID",
                    oValues.selectedOperation
                );

                oAction.setParameter(
                    "SparePartID",
                    oValues.selectedSparePart
                );

                oAction.setParameter(
                    "TechnicianID",
                    oValues.technicianID
                );

                oAction.setParameter("quantity", fQuantity);

                await oAction.execute();

                MessageToast.show(
                    "Spare part consumed successfully."
                );

                oData.setProperty("/quantity", "");
                oData.setProperty("/selectedSparePart", "");
                oData.setProperty("/selectedOperation", "");
                oData.setProperty("/selectedWorkOrder", "");
                oData.setProperty("/operations", []);
                oData.setProperty("/availableStock", "");

                await this._loadData();

            } catch (oError) {
                console.error(
                    "Spare part consumption failed:",
                    oError
                );

                MessageBox.error(
                    oError.message ||
                    "Unable to consume the spare part."
                );
            } finally {
                oView.setBusy(false);
            }
        },

        _loadHistory: async function () {
            var aHistory = await this._getList("/PartConsumptions", {
                $expand: {
                    workOrder: {
                        $select: ["orderNumber"]
                    },
                    sparePart: {
                        $select: ["partNumber", "partName"]
                    },
                    operation: {
                        $select: ["operationName"]
                    }
                },
                $orderby: "consumedAt desc"
            });

            this.getView()
                .getModel("consumption")
                .setProperty("/history", aHistory);
        },

        onNavBack: function () {
            this.getOwnerComponent()
                .getRouter()
                .navTo("Routetechnician");
        }
    });
});
