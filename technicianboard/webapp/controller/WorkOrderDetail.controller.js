
sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/core/Fragment",
    "sap/m/MessageBox",
    "sap/m/MessageToast",
    "technicianboard/model/formatter"
], function (Controller, Fragment, MessageBox, MessageToast, formatter) {
    "use strict";

    return Controller.extend("technicianboard.controller.WorkOrderDetail", {

        formatter: formatter,

        onInit: function () {
            this.getOwnerComponent()
                .getRouter()
                .getRoute("RouteWorkOrderDetail")
                .attachPatternMatched(this._onRouteMatched, this);
        },

        _onRouteMatched: async function (oEvent) {
            var sWorkOrderId = oEvent.getParameter("arguments").workOrderId;
            var oView = this.getView();
            var oModel = this.getOwnerComponent().getModel();

            oView.setBusy(true);

            if (this._oWorkOrderBinding) {
                this._oWorkOrderBinding.destroy();
            }

            try {
                this._oWorkOrderBinding = oModel.bindContext(
                    "/WorkOrders(" + sWorkOrderId + ")",
                    undefined,
                    {
                        $expand: {
                            equipment: {
                                $select: [
                                    "equipmentCode",
                                    "equipmentName"
                                ]
                            },
                            operations: {
                                $select: [
                                    "ID",
                                    "sequenceNumber",
                                    "operationName",
                                    "plannedHours",
                                    "actualHours",
                                    "isMandatory",
                                    "status"
                                ]
                            },
                            assignments: {
                                $select: ["technicianUserId"],
                                $expand: {
                                    technician: {
                                        $select: ["ID", "userId", "email"]
                                    }
                                }
                            }
                        }
                    }
                );

                var oContext = this._oWorkOrderBinding.getBoundContext();

                oView.setBindingContext(oContext);

                this._oWorkOrderData = await oContext.requestObject();

            } catch (oError) {
                console.error("Failed to load work order details:", oError);

                MessageBox.error(
                    "Unable to load work order details. Please try again."
                );

            } finally {
                oView.setBusy(false);
            }
        },

        onConfirmOperation: async function (oEvent) {
            var oContext = oEvent.getSource().getBindingContext();

            if (!oContext) {
                MessageBox.error("Unable to identify the selected operation.");
                return;
            }

            this._oSelectedOperation = oContext.getObject();

            if (!this._oConfirmDialog) {
                this._oConfirmDialog = await Fragment.load({
                    id: this.getView().getId(),
                    name: "technicianboard.fragments.ConfirmOperation",
                    controller: this
                });

                this.getView().addDependent(this._oConfirmDialog);
            }

            this.byId("startTimePicker").setDateValue(new Date());
            this.byId("stopTimePicker").setDateValue(null);
            this.byId("workDescriptionInput").setValue("");
            this.byId("findingsInput").setValue("");
            this.byId("meterReadingInput").setValue("");
            this.byId("markCompletedCheckBox").setSelected(false);

            this._oConfirmDialog.open();
        },

        onSubmitConfirmation: async function () {
            var oView = this.getView();
            var oModel = this.getOwnerComponent().getModel();

            var oStartTime = this.byId("startTimePicker").getDateValue();
            var oStopTime = this.byId("stopTimePicker").getDateValue();

            var sWorkDescription = this.byId("workDescriptionInput").getValue().trim();
            var sFindings = this.byId("findingsInput").getValue().trim();
            var sMeterReading = this.byId("meterReadingInput").getValue().trim();
            var bMarkCompleted = this.byId("markCompletedCheckBox").getSelected();

            if (!oStartTime || !oStopTime) {
                MessageBox.warning("Please enter both start time and stop time.");
                return;
            }

            if (oStopTime <= oStartTime) {
                MessageBox.warning("Stop time must be later than start time.");
                return;
            }

            if (!sWorkDescription) {
                MessageBox.warning("Please enter the work description.");
                return;
            }

            var aAssignments = this._oWorkOrderData.assignments || [];

            var oAssignment = aAssignments.find(function (oItem) {
                return oItem.technician && oItem.technician.ID;
            });

            if (!oAssignment) {
                MessageBox.error("No technician record was found for this assignment.");
                return;
            }

            oView.setBusy(true);

            try {
                var oAction = oModel.bindContext("/confirmOperation(...)");

                oAction.setParameter("WorkOrderID", this._oWorkOrderData.ID);
                oAction.setParameter("OperationID", this._oSelectedOperation.ID);
                oAction.setParameter("TechnicianID", oAssignment.technician.ID);
                oAction.setParameter("startTime", oStartTime.toISOString());
                oAction.setParameter("stopTime", oStopTime.toISOString());
                oAction.setParameter("workDescription", sWorkDescription);
                oAction.setParameter("findings", sFindings);
                oAction.setParameter(
                    "meterReading",
                    sMeterReading ? Number(sMeterReading) : null
                );
                oAction.setParameter("markCompleted", bMarkCompleted);

                await oAction.execute();

                oAction.destroy();

                this._oConfirmDialog.close();

                MessageToast.show("Operation confirmation submitted successfully.");

                await this._reloadWorkOrder();

            } catch (oError) {
                console.error("Operation confirmation failed:", oError);

                MessageBox.error(
                    oError.message || "Unable to submit operation confirmation."
                );

            } finally {
                oView.setBusy(false);
            }
        },

        onCancelConfirmation: function () {
            if (this._oConfirmDialog) {
                this._oConfirmDialog.close();
            }
        },

        _reloadWorkOrder: async function () {
            if (this._oWorkOrderBinding) {
                await this._oWorkOrderBinding.refresh();
                this._oWorkOrderData = await this._oWorkOrderBinding
                    .getBoundContext()
                    .requestObject();
            }
        },

        onCompleteWorkOrder: async function () {
            if (!this._oCompleteDialog) {
                this._oCompleteDialog = await Fragment.load({
                    id: this.getView().getId(),
                    name: "technicianboard.fragments.CompleteWorkOrder",
                    controller: this
                });

                this.getView().addDependent(this._oCompleteDialog);
            }

            this.byId("closureCodeSelect").setSelectedKey("Repaired");
            this.byId("completionRemarksInput").setValue("");

            this._oCompleteDialog.open();
        },

        onSubmitCompleteWorkOrder: async function () {
            var oView = this.getView();
            var oModel = this.getOwnerComponent().getModel();

            var sClosureCode = this.byId("closureCodeSelect").getSelectedKey();
            var sRemarks = this.byId("completionRemarksInput").getValue().trim();

            if (!sClosureCode) {
                MessageBox.warning("Please select a closure code.");
                return;
            }

            if (!sRemarks) {
                MessageBox.warning("Please enter completion remarks.");
                return;
            }

            oView.setBusy(true);

            try {
                var oAction = oModel.bindContext("/completeOrder(...)");

                oAction.setParameter("WorkOrderID", this._oWorkOrderData.ID);
                oAction.setParameter("closureCode", sClosureCode);
                oAction.setParameter("completionRemarks", sRemarks);

                await oAction.execute();
                oAction.destroy();

                this._oCompleteDialog.close();

                MessageToast.show("Work order completed successfully.");

                await this._reloadWorkOrder();

            } catch (oError) {
                console.error("Complete work order failed:", oError);

                MessageBox.error(
                    oError.message || "Unable to complete work order."
                );

            } finally {
                oView.setBusy(false);
            }
        },

        onCancelCompleteWorkOrder: function () {
            if (this._oCompleteDialog) {
                this._oCompleteDialog.close();
            }
        },


        onNavBack: function () {
            this.getOwnerComponent()
                .getRouter()
                .navTo("RouteMyWorkOrders", {}, true);
        },

        onExit: function () {
            if (this._oConfirmDialog) {
                this._oConfirmDialog.destroy();
                this._oConfirmDialog = null;
            }

            if (this._oWorkOrderBinding) {
                this._oWorkOrderBinding.destroy();
                this._oWorkOrderBinding = null;
            }

            if (this._oCompleteDialog) {
                this._oCompleteDialog.destroy();
                this._oCompleteDialog = null;
            }
        }

    });
});
