
sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/ui/model/Sorter",
    "sap/m/MessageBox",
    "sap/m/MessageToast",
    "sap/m/Dialog",
    "sap/m/TextArea",
    "sap/m/Button",
    "sap/m/Label",
    "sap/m/VBox"
], function (
    Controller,
    JSONModel,
    Filter,
    FilterOperator,
    Sorter,
    MessageBox,
    MessageToast,
    Dialog,
    TextArea,
    Button,
    Label,
    VBox
) {
    "use strict";

    return Controller.extend(
        "managerdashboard.controller.PendingApproval",
        {

            onInit: function () {
                var oApprovalModel = new JSONModel({
                    items: [],
                    count: 0
                });

                this.getView().setModel(
                    oApprovalModel,
                    "approval"
                );

                this._loadPendingApprovals();
            },

            // Load pending approval work orders
            _loadPendingApprovals: async function () {
                var oModel = this.getOwnerComponent().getModel();

                if (!oModel) {
                    MessageBox.error(
                        "OData V4 model is not configured."
                    );
                    return;
                }

                try {
                    var aFilters = [
                        new Filter(
                            "approvalStatus",
                            FilterOperator.EQ,
                            "Pending"
                        )
                    ];

                    var oListBinding = oModel.bindList(
                        "/WorkOrders",
                        undefined,
                        [
                            new Sorter("modifiedAt", true)
                        ],
                        aFilters,
                        {
                            $select: "ID,orderNumber,orderType,status,approvalStatus,estimatedCost,actualCost,modifiedAt"
                        }
                    );

                    var aContexts =
                        await oListBinding.requestContexts(0, 100);

                    var aItems = aContexts.map(function (oContext) {
                        return oContext.getObject();
                    });

                    var oApprovalModel =
                        this.getView().getModel("approval");

                    oApprovalModel.setProperty("/items", aItems);
                    oApprovalModel.setProperty("/count", aItems.length);

                } catch (oError) {
                    MessageBox.error(
                        "Failed to load pending approvals: " +
                        oError.message
                    );
                }
            },

            // Refresh
            onRefresh: function () {
                this._loadPendingApprovals();
            },

            // Dashboard navigation
            onDashboard: function () {
                this.getOwnerComponent().getRouter().navTo(
                    "RouteManagerDashboard"
                );
            },

            // Current page navigation
            onPendingApprovals: function () {
                this._loadPendingApprovals();
            },

            // Completed work orders
            onCompletedWorkOrders: function () {
                this.getOwnerComponent().getRouter().navTo(
                    "CompletedWorkOrders"
                );
            },

            // Work order closure
            onWorkOrderClosure: function () {
                this.getOwnerComponent().getRouter().navTo(
                    "WorkOrderClosure"
                );
            },

            // Approve button
            onApprove: function (oEvent) {
                var oContext = oEvent.getSource().getBindingContext(
                    "approval"
                );

                var oWorkOrder = oContext.getObject();

                this._openDecisionDialog(
                    "approveWorkOrder",
                    oWorkOrder
                );
            },

            // Reject button
            onReject: function (oEvent) {
                var oContext = oEvent.getSource().getBindingContext(
                    "approval"
                );

                var oWorkOrder = oContext.getObject();

                this._openDecisionDialog(
                    "rejectWorkOrder",
                    oWorkOrder
                );
            },

            // Approval / Rejection remarks dialog
            _openDecisionDialog: function (sAction, oWorkOrder) {
                var that = this;

                var bApprove =
                    sAction === "approveWorkOrder";

                var oRemarksInput = new TextArea({
                    width: "100%",
                    rows: 4,
                    placeholder: "Enter your remarks..."
                });

                var oDialog = new Dialog({
                    title: bApprove ?
                        "Approve Work Order" :
                        "Reject Work Order",

                    contentWidth: "450px",
                    content: [
                        new VBox({
                            width: "100%",
                            items: [
                                new Label({
                                    text: "Work Order: " +
                                        oWorkOrder.orderNumber
                                }),

                                new Label({
                                    text: "Remarks",
                                    required: true
                                }),

                                oRemarksInput
                            ]
                        })
                    ],

                    beginButton: new Button({
                        text: bApprove ? "Approve" : "Reject",
                        type: bApprove ? "Accept" : "Reject",

                        press: async function () {
                            var sRemarks =
                                oRemarksInput.getValue().trim();

                            if (!sRemarks) {
                                MessageBox.warning(
                                    "Please enter remarks."
                                );
                                return;
                            }

                            await that._executeDecision(
                                sAction,
                                oWorkOrder.ID,
                                sRemarks,
                                oDialog
                            );
                        }
                    }),

                    endButton: new Button({
                        text: "Cancel",
                        press: function () {
                            oDialog.close();
                        }
                    }),

                    afterClose: function () {
                        oDialog.destroy();
                    }
                });

                this.getView().addDependent(oDialog);
                oDialog.open();
            },

            // Execute CAP approval / rejection action
            _executeDecision: async function (
                sAction,
                sWorkOrderID,
                sRemarks,
                oDialog
            ) {
                var oModel = this.getOwnerComponent().getModel();

                try {
                    var oOperation = oModel.bindContext(
                        "/" + sAction + "(...)"
                    );

                    oOperation.setParameter(
                        "WorkOrderID",
                        sWorkOrderID
                    );

                    oOperation.setParameter(
                        "remarks",
                        sRemarks
                    );

                    await oOperation.execute();

                    oDialog.close();

                    MessageToast.show(
                        sAction === "approveWorkOrder" ?
                            "Work order approved successfully." :
                            "Work order rejected successfully."
                    );

                    await this._loadPendingApprovals();

                } catch (oError) {
                    MessageBox.error(
                        "Unable to process the work order: " +
                        oError.message
                    );
                }
            }

        }
    );
});
