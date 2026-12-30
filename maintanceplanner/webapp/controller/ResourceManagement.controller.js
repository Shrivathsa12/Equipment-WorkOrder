
sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/ui/core/Fragment",
    "sap/m/MessageBox",
    "sap/m/MessageToast"
], function (
    Controller,
    JSONModel,
    Fragment,
    MessageBox,
    MessageToast
) {
    "use strict";

    return Controller.extend("maintanceplanner.controller.ResourceManagement", {

        onInit: function () {
            this.getView().setModel(new JSONModel({
                dialogTitle: "Create Technician",
                mode: "Create",
                ID: null,
                userId: "",
                name: "",
                email: "",
                skill: "",
                isActive: true
            }), "technicianForm");

            this.getView().setModel(new JSONModel({
                dialogTitle: "Create Spare Part",
                mode: "Create",
                ID: null,
                partNumber: "",
                partName: "",
                unitOfMeasure: "",
                standardCost: "0",
                stockQuantity: "0"
            }), "sparePartForm");

            this._pTechnicianDialog = null;
            this._pSparePartDialog = null;
            this._oTechnicianContext = null;
            this._oSparePartContext = null;
        },

        _getTechnicianDialog: function () {
            if (!this._pTechnicianDialog) {
                this._pTechnicianDialog = Fragment.load({
                    id: this.getView().getId(),
                    name: "maintanceplanner.fragments.TechnicianDialog",
                    controller: this
                }).then(function (oDialog) {
                    this.getView().addDependent(oDialog);
                    return oDialog;
                }.bind(this));
            }

            return this._pTechnicianDialog;
        },

        _getSparePartDialog: function () {
            if (!this._pSparePartDialog) {
                this._pSparePartDialog = Fragment.load({
                    id: this.getView().getId(),
                    name: "maintanceplanner.fragments.SparePartDialog",
                    controller: this
                }).then(function (oDialog) {
                    this.getView().addDependent(oDialog);
                    return oDialog;
                }.bind(this));
            }

            return this._pSparePartDialog;
        },


        _getNextTechnicianNumber: async function () {
            const oModel = this.getView().getModel();
            const oBinding = oModel.bindList("/Technicians");
            const aContexts = await oBinding.requestContexts(0, 1000);

            let iMaxNumber = 0;

            aContexts.forEach(function (oContext) {
                const sUserId = oContext.getProperty("userId") || "";
                const aMatch = sUserId.match(/^TECH-(\d+)$/i);

                if (aMatch) {
                    iMaxNumber = Math.max(iMaxNumber, Number(aMatch[1]));
                }
            });

            return "TECH-" + String(iMaxNumber + 1).padStart(3, "0");
        },


        onCreateTechnician: async function () {
            this._oTechnicianContext = null;

            try {
                const sTechnicianNumber = await this._getNextTechnicianNumber();

                this.getView().getModel("technicianForm").setData({
                    dialogTitle: "Create Technician",
                    mode: "Create",
                    ID: null,
                    userId: sTechnicianNumber,
                    name: "",
                    email: "",
                    skill: "",
                    isActive: true
                });

                const oDialog = await this._getTechnicianDialog();
                oDialog.open();

            } catch (oError) {
                MessageBox.error(oError.message);
            }
        },

        onEditTechnician: async function (oEvent) {
            this._oTechnicianContext = oEvent.getSource()
                .getBindingContext();

            const oTechnician = this._oTechnicianContext.getObject();

            this.getView().getModel("technicianForm").setData({
                dialogTitle: "Edit Technician",
                mode: "Edit",
                ID: oTechnician.ID,
                userId: oTechnician.userId || "",
                name: oTechnician.name || "",
                email: oTechnician.email || "",
                skill: oTechnician.skill || "",
                isActive: oTechnician.isActive
            });

            const oDialog = await this._getTechnicianDialog();
            oDialog.open();
        },

        onSaveTechnician: async function () {
            const oForm = this.getView()
                .getModel("technicianForm").getData();

            if (!oForm.userId.trim() || !oForm.name.trim()) {
                MessageBox.warning("Enter User ID and Technician Name.");
                return;
            }

            const sEmail = (oForm.email || "").trim();

            const sEmailPattern = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

            if (!sEmail) {
                MessageBox.warning("Technician email is required.");
                return;
            }

            if (!sEmailPattern.test(sEmail)) {
                MessageBox.error(
                    "Invalid email format. Example: technician@gmail.com"
                );
                this.byId("technicianDialogEmailInput").setValueState("Error");
                this.byId("technicianDialogEmailInput").setValueStateText(
                    "Enter a valid email address."
                );
                return;
            }

            this.byId("technicianDialogEmailInput").setValueState("None");

            const oPayload = {
                userId: oForm.userId.trim(),
                name: oForm.name.trim(),
                email: sEmail.toLowerCase(),
                skill: oForm.skill.trim() || null,
                isActive: Boolean(oForm.isActive)
            };

            try {
                const oModel = this.getView().getModel();

                if (oForm.mode === "Create") {
                    const oListBinding = oModel.bindList("/Technicians");
                    const oContext = oListBinding.create(oPayload);

                    await oContext.created();
                } else {
                    await Promise.all([
                        this._oTechnicianContext.setProperty("name", oPayload.name),
                        this._oTechnicianContext.setProperty("email", oPayload.email),
                        this._oTechnicianContext.setProperty("skill", oPayload.skill),
                        this._oTechnicianContext.setProperty("isActive", oPayload.isActive)
                    ]);

                    await oModel.submitBatch("$auto");
                }

                const oDialog = await this._getTechnicianDialog();
                oDialog.close();

                this.onRefreshTechnicians();
                MessageToast.show("Technician saved successfully.");

            } catch (oError) {
                MessageBox.error(
                    oError.message || "Unable to save technician."
                );
            }
        },

        onCancelTechnician: async function () {
            const oDialog = await this._getTechnicianDialog();
            oDialog.close();
        },

        _getNextSparePartNumber: async function () {
            const oModel = this.getView().getModel();
            const oBinding = oModel.bindList("/SpareParts");
            const aContexts = await oBinding.requestContexts(0, 1000);

            let iMaxNumber = 0;

            aContexts.forEach(function (oContext) {
                const sPartNumber = oContext.getProperty("partNumber") || "";
                const aMatch = sPartNumber.match(/^SP-(\d+)$/i);

                if (aMatch) {
                    iMaxNumber = Math.max(iMaxNumber, Number(aMatch[1]));
                }
            });

            return "SP-" + String(iMaxNumber + 1).padStart(3, "0");
        },


        onCreateSparePart: async function () {
            this._oSparePartContext = null;

            try {
                const sPartNumber = await this._getNextSparePartNumber();

                this.getView().getModel("sparePartForm").setData({
                    dialogTitle: "Create Spare Part",
                    mode: "Create",
                    ID: null,
                    partNumber: sPartNumber,
                    partName: "",
                    unitOfMeasure: "",
                    standardCost: "0",
                    stockQuantity: "0"
                });

                const oDialog = await this._getSparePartDialog();
                oDialog.open();

            } catch (oError) {
                MessageBox.error(oError.message);
            }
        },

        onEditSparePart: async function (oEvent) {
            this._oSparePartContext = oEvent.getSource()
                .getBindingContext();

            const oPart = this._oSparePartContext.getObject();

            this.getView().getModel("sparePartForm").setData({
                dialogTitle: "Edit Spare Part",
                mode: "Edit",
                ID: oPart.ID,
                partNumber: oPart.partNumber || "",
                partName: oPart.partName || "",
                unitOfMeasure: oPart.unitOfMeasure || "",
                standardCost: String(oPart.standardCost ?? 0),
                stockQuantity: String(oPart.stockQuantity ?? 0)
            });

            const oDialog = await this._getSparePartDialog();
            oDialog.open();
        },

        onSaveSparePart: async function () {
            const oForm = this.getView()
                .getModel("sparePartForm").getData();

            const fCost = Number(oForm.standardCost);
            const fStock = Number(oForm.stockQuantity);

            if (
                !oForm.partNumber.trim() ||
                !oForm.partName.trim() ||
                !oForm.unitOfMeasure.trim()
            ) {
                MessageBox.warning(
                    "Enter Part Number, Part Name and Unit of Measure."
                );
                return;
            }

            if (
                !Number.isFinite(fCost) ||
                fCost < 0 ||
                !Number.isFinite(fStock) ||
                fStock < 0
            ) {
                MessageBox.warning(
                    "Enter valid non-negative cost and stock values."
                );
                return;
            }

            const oPayload = {
                partNumber: oForm.partNumber.trim(),
                partName: oForm.partName.trim(),
                unitOfMeasure: oForm.unitOfMeasure.trim(),
                standardCost: fCost,
                stockQuantity: fStock
            };

            try {
                const oModel = this.getView().getModel();

                if (oForm.mode === "Create") {
                    const oListBinding = oModel.bindList("/SpareParts");
                    const oContext = oListBinding.create(oPayload);

                    await oContext.created();
                } else {
                    this._oSparePartContext.setProperty(
                        "partName",
                        oPayload.partName
                    );

                    this._oSparePartContext.setProperty(
                        "unitOfMeasure",
                        oPayload.unitOfMeasure
                    );

                    this._oSparePartContext.setProperty(
                        "standardCost",
                        oPayload.standardCost
                    );

                    this._oSparePartContext.setProperty(
                        "stockQuantity",
                        oPayload.stockQuantity
                    );

                    await oModel.submitBatch("$auto");
                }

                const oDialog = await this._getSparePartDialog();
                oDialog.close();

                this.onRefreshSpareParts();
                MessageToast.show("Spare part saved successfully.");

            } catch (oError) {
                MessageBox.error(
                    oError.message || "Unable to save spare part."
                );
            }
        },

        onCancelSparePart: async function () {
            const oDialog = await this._getSparePartDialog();
            oDialog.close();
        },

        onRefreshTechnicians: function () {
            const oBinding = this.byId("techniciansTable")
                .getBinding("items");

            if (oBinding) {
                oBinding.refresh();
            }
        },

        onRefreshSpareParts: function () {
            const oBinding = this.byId("sparePartsTable")
                .getBinding("items");

            if (oBinding) {
                oBinding.refresh();
            }
        },

        onNavBack: function () {
            this.getOwnerComponent().getRouter().navTo(
                "RoutePlannerDashboard",
                {},
                true
            );
        },

        onExit: function () {
            if (this._pTechnicianDialog) {
                this._pTechnicianDialog.then(function (oDialog) {
                    oDialog.destroy();
                });
            }

            if (this._pSparePartDialog) {
                this._pSparePartDialog.then(function (oDialog) {
                    oDialog.destroy();
                });
            }
        }

    });
});
