
sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageBox",
    "sap/m/MessageToast"
], function (Controller, JSONModel, MessageBox, MessageToast) {
    "use strict";

    return Controller.extend("productionuser.controller.ReportBreakdown", {

        onInit: function () {
            var oFormModel = new JSONModel({
                equipment: "",
                location: "",
                symptom: "",
                description: "",
                requestedPriority: "Medium",
                safetyImpact: "None",
                productionImpact: "None",
                category: "Mechanical",
                photoSummary: "No photos selected."
            });

            this.getView().setModel(oFormModel, "form");
            this._aPhotos = [];

            var multicombo = new JSONModel({
                items: [{
                    key: "1",
                    text: "low"

                },
                {
                    key: "2",
                    text: "medium"
                },
                {
                    key: "3",
                    text: "high"
                },
                {
                    key: "4",
                    text: "critical"
                }]
            });

            this.getView().setModel(multicombo, "multicombo");
        },

        onEquipmentChange: function (oEvent) {
            var oSelectedItem = oEvent.getParameter("selectedItem");

            if (!oSelectedItem) {
                return;
            }

            var oContext = oSelectedItem.getBindingContext();
            var sLocation = "";

            if (oContext) {
                sLocation = oContext.getProperty("location/locationName") || "";
            }

            var oFormModel = this.getView().getModel("form");

            oFormModel.setProperty("/equipment", oSelectedItem.getKey());
            oFormModel.setProperty("/location", sLocation);
        },

        onPhotoChange: function (oEvent) {
            this._aPhotos = Array.from(oEvent.getParameter("files") || []);

            this.getView().getModel("form").setProperty(
                "/photoSummary",
                this._aPhotos.length + " photo(s) selected."
            );
        },

        onSubmitBreakdown: async function () {
            var oForm = this.getView().getModel("form").getData();

            if (
                !oForm.equipment ||
                !oForm.symptom.trim() ||
                !oForm.requestedPriority ||
                !oForm.category
            ) {
                MessageBox.warning("Please fill in all mandatory fields.");
                return;
            }

            if (this._aPhotos.length > 3) {
                MessageBox.warning("Please select a maximum of 3 photos.");
                return;
            }

            this.getView().setBusy(true);

            try {
                var aPhotos = await Promise.all(
                    this._aPhotos.map(function (oFile) {
                        return new Promise(function (resolve, reject) {
                            var oReader = new FileReader();

                            oReader.onload = function () {
                                resolve({
                                    fileName: oFile.name,
                                    mimeType: oFile.type,
                                    content: oReader.result.split(",")[1]
                                });
                            };

                            oReader.onerror = reject;
                            oReader.readAsDataURL(oFile);
                        });
                    })
                );

                var oModel = this.getOwnerComponent().getModel();
                var oAction = oModel.bindContext("/reportBreakdown(...)");

                oAction.setParameter("equipment", oForm.equipment);
                oAction.setParameter("symptom", oForm.symptom.trim());
                oAction.setParameter("description", oForm.description);
                oAction.setParameter("requestedPriority", oForm.requestedPriority);
                oAction.setParameter("safetyImpact", oForm.safetyImpact);
                oAction.setParameter("productionImpact", oForm.productionImpact);
                oAction.setParameter("category", oForm.category);
                oAction.setParameter("photos", aPhotos);

                await oAction.execute();

                this.getView().setBusy(false);

                MessageBox.success("Maintenance request submitted successfully.", {
                    onClose: function () {
                        this._resetForm();
                        this.getOwnerComponent().getRouter().navTo("RouteProductionUser");
                    }.bind(this)
                });

            } catch (oError) {
                this.getView().setBusy(false);

                MessageBox.error(
                    oError.message || "Unable to submit maintenance request."
                );
            }
        },

        onClearForm: function () {
            this._resetForm();
            MessageToast.show("Form cleared");
        },

        _resetForm: function () {
            this.getView().getModel("form").setData({
                equipment: "",
                location: "",
                symptom: "",
                description: "",
                requestedPriority: "Medium",
                safetyImpact: "None",
                productionImpact: "None",
                category: "Mechanical",
                photoSummary: "No photos selected."
            });

            this._aPhotos = [];
            this.byId("breakdownPhotoUploader").clear();
        },

        onNavBack: function () {
            this.getOwnerComponent().getRouter().navTo("RouteProductionUser");
        }

    });
});
