sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/ui/core/Fragment",
    "sap/m/MessageToast",
    "sap/m/MessageBox"
], function (Controller, JSONModel, Fragment, MessageToast, MessageBox) {
    "use strict";

    return Controller.extend("maintanceplanner.controller.MaintenanceManagement", {

        onInit: function () {
            this.getView().setModel(new JSONModel({
                items: []
            }), "plans");

            this.getView().setModel(new JSONModel({
                items: []
            }), "equipment");

            this.getView().setModel(new JSONModel({
                items: []
            }), "locations");

            this.getView().setModel(new JSONModel({
                upcoming: [],
                overdue: []
            }), "planOverview");

            this.getView().setModel(new JSONModel({
                dialogTitle: "Create Maintenance Plan",
                ID: null,
                planCode: "",
                planName: "",
                equipment_ID: "",
                triggerType: "Calendar",
                intervalValue: "",
                leadDays: 7,
                nextDueDate: "",
                nextDueReading: "",
                isActive: true,
                mode: "Create"
            }), "planForm");

            this.getView().setModel(new JSONModel({
                dialogTitle: "Create Equipment",
                ID: null,
                equipmentCode: "",
                equipmentName: "",
                description: "",
                manufacturer: "",
                serialNumber: "",
                criticality: "Medium",
                location_ID: "",
                parentEquipment_ID: "",
                warrantyEndDate: "",
                meterUnit: "",
                currentReading: "",
                mode: "Create"
            }), "equipmentForm");

            this.getView().setModel(new JSONModel({
                dialogTitle: "Create Location",
                ID: null,
                locationCode: "",
                locationName: "",
                parentLocation_ID: "",
                mode: "Create"
            }), "locationForm");

            this._aPlans = [];
            this._aEquipment = [];
            this._aLocations = [];

            this._mPlanContexts = {};
            this._mEquipmentContexts = {};
            this._mLocationContexts = {};

            this._sPlanSearch = "";
            this._sEquipmentSearch = "";

            this._loadMaintenancePlans();
            this._loadEquipment();
            this._loadLocations();
        },

        // Maintenance Plan Fragment

        _getMaintenancePlanDialog: async function () {
            if (!this._oMaintenancePlanDialog) {
                this._oMaintenancePlanDialog = await Fragment.load({
                    id: this.getView().getId(),
                    name: "maintanceplanner.fragments.MaintenancePlanDialog",
                    controller: this
                });

                this.getView().addDependent(this._oMaintenancePlanDialog);
            }

            return this._oMaintenancePlanDialog;
        },


        _getEquipmentDialog: async function () {
            if (!this._oEquipmentDialog) {
                this._oEquipmentDialog = await Fragment.load({
                    id: this.getView().getId(),
                    name: "maintanceplanner.fragments.EquipmentDialog",
                    controller: this
                });

                this.getView().addDependent(this._oEquipmentDialog);
            }

            return this._oEquipmentDialog;
        },


        _loadMaintenancePlans: async function () {
            var oModel = this.getOwnerComponent().getModel();

            this.getView().setBusy(true);

            try {
                var oBinding = oModel.bindList(
                    "/MaintenancePlans",
                    null,
                    null,
                    null,
                    {
                        $expand: "equipment"
                    }
                );

                var aContexts = await oBinding.requestContexts(0, 1000);

                this._mPlanContexts = {};

                this._aPlans = aContexts.map(function (oContext) {
                    var oPlan = oContext.getObject();

                    this._mPlanContexts[oPlan.ID] = oContext;

                    return Object.assign({}, oPlan, {
                        equipmentName: oPlan.equipment ?
                            oPlan.equipment.equipmentName : "-",

                        intervalDisplay: oPlan.intervalValue +
                            (oPlan.triggerType === "Meter" ?
                                " " + (oPlan.equipment &&
                                    oPlan.equipment.meterUnit ?
                                    oPlan.equipment.meterUnit : "Units") :
                                " Days"),

                        activeDisplay: oPlan.isActive ? "Active" : "Inactive",
                        activeState: oPlan.isActive ? "Success" : "None"
                    });
                }.bind(this));

                this._applyPlanFilters();
                this._updatePlanOverview();

            } catch (oError) {
                MessageBox.error(
                    "Unable to load maintenance plans: " + oError.message
                );
            } finally {
                this.getView().setBusy(false);
            }
        },


        _loadEquipment: async function () {
            var oModel = this.getOwnerComponent().getModel();

            this.getView().setBusy(true);

            try {
                var oBinding = oModel.bindList(
                    "/Equipment",
                    null,
                    null,
                    null,
                    {
                        $expand: "location"
                    }
                );

                var aContexts = await oBinding.requestContexts(0, 1000);

                this._mEquipmentContexts = {};

                this._aEquipment = aContexts.map(function (oContext) {
                    var oEquipment = oContext.getObject();
                    var sState = "None";

                    this._mEquipmentContexts[oEquipment.ID] = oContext;

                    switch (oEquipment.criticality) {
                        case "Low":
                            sState = "Success";
                            break;
                        case "Medium":
                            sState = "Information";
                            break;
                        case "High":
                            sState = "Warning";
                            break;
                        case "Critical":
                            sState = "Error";
                            break;
                    }

                    return Object.assign({}, oEquipment, {
                        locationName: oEquipment.location ?
                            oEquipment.location.locationName : "-",
                        criticalityState: sState
                    });
                }.bind(this));

                this._applyEquipmentFilters();

            } catch (oError) {
                MessageBox.error(
                    "Unable to load equipment: " + oError.message
                );
            } finally {
                this.getView().setBusy(false);
            }
        },


        _loadLocations: async function () {
            var oModel = this.getOwnerComponent().getModel();

            try {
                var oBinding = oModel.bindList(
                    "/EquipmentLocations",
                    null,
                    null,
                    null,
                    {
                        $expand: "parentLocation"
                    }
                );

                var aContexts = await oBinding.requestContexts(0, 1000);

                this._mLocationContexts = {};

                this._aLocations = aContexts.map(function (oContext) {
                    var oLocation = oContext.getObject();

                    this._mLocationContexts[oLocation.ID] = oContext;

                    return oLocation;
                }.bind(this));

                this.getView().getModel("locations").setProperty(
                    "/items",
                    this._aLocations
                );

            } catch (oError) {
                MessageBox.error(
                    "Unable to load equipment locations: " + oError.message
                );
            }
        },



        onPlanSearch: function (oEvent) {
            this._sPlanSearch = oEvent.getParameter("newValue") || "";
            this._applyPlanFilters();
        },

        onPlanFilterChange: function () {
            this._applyPlanFilters();
        },

        _applyPlanFilters: function () {
            var sSearch = this._sPlanSearch.toLowerCase();

            var sTrigger = this.byId(
                "maintenancePlanTriggerFilter"
            ).getSelectedKey();

            var sActive = this.byId(
                "maintenancePlanActiveFilter"
            ).getSelectedKey();

            var aFiltered = this._aPlans.filter(function (oPlan) {
                var bSearchMatch =
                    !sSearch ||
                    (oPlan.planCode || "").toLowerCase().includes(sSearch) ||
                    (oPlan.planName || "").toLowerCase().includes(sSearch) ||
                    (oPlan.equipmentName || "").toLowerCase().includes(sSearch);

                var bTriggerMatch =
                    sTrigger === "All" ||
                    oPlan.triggerType === sTrigger;

                var bActiveMatch =
                    sActive === "All" ||
                    String(oPlan.isActive) === sActive;

                return bSearchMatch && bTriggerMatch && bActiveMatch;
            });

            this.getView().getModel("plans").setProperty("/items", aFiltered);
        },

        // Upcoming and Overdue Maintenance Overview

        _updatePlanOverview: function () {
            var oToday = new Date();
            oToday.setHours(0, 0, 0, 0);

            var aUpcoming = [];
            var aOverdue = [];

            this._aPlans.forEach(function (oPlan) {
                if (!oPlan.isActive) {
                    return;
                }

                var oOverviewPlan = Object.assign({}, oPlan);
                var bOverdue = false;
                var bUpcoming = false;

                if (oPlan.triggerType === "Calendar" && oPlan.nextDueDate) {
                    var oDueDate;

                    if (typeof oPlan.nextDueDate === "string" &&
                        /^\d{4}-\d{2}-\d{2}$/.test(oPlan.nextDueDate)) {
                        var aParts = oPlan.nextDueDate.split("-");
                        oDueDate = new Date(
                            Number(aParts[0]),
                            Number(aParts[1]) - 1,
                            Number(aParts[2])
                        );
                    } else {
                        oDueDate = new Date(oPlan.nextDueDate);
                    }

                    if (isNaN(oDueDate.getTime())) {
                        return;
                    }

                    oDueDate.setHours(0, 0, 0, 0);

                    var iLeadDays = Number(oPlan.leadDays || 0);
                    var oUpcomingLimit = new Date(oToday);
                    oUpcomingLimit.setDate(
                        oUpcomingLimit.getDate() + iLeadDays
                    );

                    bOverdue = oDueDate < oToday;
                    bUpcoming = !bOverdue && oDueDate <= oUpcomingLimit;

                    oOverviewPlan.overviewDueDisplay =
                        oDueDate.toLocaleDateString();

                    oOverviewPlan.overviewRemaining = bOverdue ?
                        "Past due" :
                        bUpcoming ? "Within lead time" : "Not yet due";

                } else if (oPlan.triggerType === "Meter") {
                    var iCurrentReading = Number(
                        oPlan.equipment &&
                        oPlan.equipment.currentReading || 0
                    );

                    if (oPlan.nextDueReading === null ||
                        oPlan.nextDueReading === undefined ||
                        oPlan.nextDueReading === "") {
                        return;
                    }

                    var iNextDueReading = Number(oPlan.nextDueReading);

                    if (isNaN(iNextDueReading)) {
                        return;
                    }

                    var iRemaining = iNextDueReading - iCurrentReading;

                    bOverdue = iRemaining <= 0;
                    bUpcoming = !bOverdue;

                    var sUnit = oPlan.equipment &&
                        oPlan.equipment.meterUnit ?
                        oPlan.equipment.meterUnit : "Units";

                    oOverviewPlan.overviewDueDisplay =
                        iNextDueReading + " " + sUnit;

                    oOverviewPlan.overviewRemaining = bOverdue ?
                        "Due reading reached" :
                        iRemaining + " " + sUnit + " remaining";
                } else {
                    return;
                }

                if (bOverdue) {
                    oOverviewPlan.overviewStatus = "Overdue";
                    oOverviewPlan.overviewState = "Error";
                    aOverdue.push(oOverviewPlan);
                } else if (bUpcoming) {
                    oOverviewPlan.overviewStatus = "Upcoming";
                    oOverviewPlan.overviewState = "Warning";
                    aUpcoming.push(oOverviewPlan);
                }
            });

            this.getView().getModel("planOverview").setData({
                upcoming: aUpcoming,
                overdue: aOverdue,
                upcomingCount: aUpcoming.length + " Plans",
                overdueCount: aOverdue.length + " Plans"
            });
        },

        // Equipment Search and Filters

        onEquipmentSearch: function (oEvent) {
            this._sEquipmentSearch = oEvent.getParameter("newValue") || "";
            this._applyEquipmentFilters();
        },

        onEquipmentFilterChange: function () {
            this._applyEquipmentFilters();
        },

        _applyEquipmentFilters: function () {
            var sSearch = this._sEquipmentSearch.toLowerCase();

            var sCriticality = this.byId(
                "equipmentCriticalityFilter"
            ).getSelectedKey();

            var aFiltered = this._aEquipment.filter(function (oEquipment) {
                var bSearchMatch =
                    !sSearch ||
                    (oEquipment.equipmentCode || "").toLowerCase().includes(sSearch) ||
                    (oEquipment.equipmentName || "").toLowerCase().includes(sSearch) ||
                    (oEquipment.manufacturer || "").toLowerCase().includes(sSearch);

                var bCriticalityMatch =
                    sCriticality === "All" ||
                    oEquipment.criticality === sCriticality;

                return bSearchMatch && bCriticalityMatch;
            });

            this.getView().getModel("equipment").setProperty("/items", aFiltered);
        },

        // Generate Next Maintenance Plan Code

        _getNextPlanCode: async function () {
            var oModel = this.getOwnerComponent().getModel();

            var oListBinding = oModel.bindList(
                "/MaintenancePlans",
                null,
                null,
                null,
                {
                    $select: "planCode"
                }
            );

            var aContexts = await oListBinding.requestContexts(0, 1000);

            var iMaxNumber = 0;

            aContexts.forEach(function (oContext) {
                var sPlanCode = oContext.getProperty("planCode");
                var iNumber = parseInt(
                    sPlanCode && sPlanCode.replace("MP-", ""),
                    10
                );

                if (!isNaN(iNumber)) {
                    iMaxNumber = Math.max(iMaxNumber, iNumber);
                }
            });

            return "MP-" + String(iMaxNumber + 1).padStart(3, "0");
        },

        // Create Maintenance Plan

        onCreatePlan: async function () {
            try {
                var oFormModel = this.getView().getModel("planForm");
                var sNextPlanCode = await this._getNextPlanCode();

                oFormModel.setData({
                    dialogTitle: "Create Maintenance Plan",
                    ID: null,
                    planCode: sNextPlanCode,
                    planName: "",
                    equipment_ID: "",
                    triggerType: "Calendar",
                    intervalValue: "",
                    leadDays: 7,
                    nextDueDate: "",
                    nextDueReading: "",
                    isActive: true,
                    mode: "Create"
                });

                var oDialog = await this._getMaintenancePlanDialog();
                oDialog.open();

            } catch (oError) {
                MessageBox.error(
                    "Unable to open maintenance plan dialog: " + oError.message
                );
            }
        },

        // Edit Maintenance Plan

        onEditPlan: async function (oEvent) {
            var oPlan = oEvent.getSource()
                .getBindingContext("plans")
                .getObject();

            this.getView().getModel("planForm").setData({
                dialogTitle: "Edit Maintenance Plan",
                ID: oPlan.ID,
                planCode: oPlan.planCode,
                planName: oPlan.planName,
                equipment_ID: oPlan.equipment_ID,
                triggerType: oPlan.triggerType,
                intervalValue: oPlan.intervalValue,
                leadDays: oPlan.leadDays,
                nextDueDate: oPlan.nextDueDate || "",
                nextDueReading: oPlan.nextDueReading ?? "",
                isActive: oPlan.isActive,
                mode: "Edit"
            });

            var oDialog = await this._getMaintenancePlanDialog();
            oDialog.open();
        },

        // Activate / Deactivate Maintenance Plan

        onTogglePlanStatus: function (oEvent) {
            var oPlan = oEvent.getSource()
                .getBindingContext("plans")
                .getObject();

            var oContext = this._mPlanContexts[oPlan.ID];

            if (!oContext) {
                MessageBox.error("Maintenance plan context not found.");
                return;
            }

            var bNewStatus = !oPlan.isActive;
            var sAction = bNewStatus ? "activate" : "deactivate";

            MessageBox.confirm(
                "Are you sure you want to " + sAction + " " +
                oPlan.planCode + "?",
                {
                    actions: [
                        MessageBox.Action.YES,
                        MessageBox.Action.NO
                    ],
                    emphasizedAction: MessageBox.Action.YES,

                    onClose: async function (sActionResult) {
                        if (sActionResult !== MessageBox.Action.YES) {
                            return;
                        }

                        this.getView().setBusy(true);

                        try {
                            await oContext.setProperty("isActive", bNewStatus);

                            MessageToast.show(
                                "Maintenance plan " + sAction +
                                "d successfully."
                            );

                            await this._loadMaintenancePlans();

                        } catch (oError) {
                            MessageBox.error(
                                "Unable to " + sAction +
                                " maintenance plan: " + oError.message
                            );
                        } finally {
                            this.getView().setBusy(false);
                        }
                    }.bind(this)
                }
            );
        },

        // Change Plan Trigger Type

        onPlanTriggerChange: function (oEvent) {
            var sTriggerType = oEvent.getSource().getSelectedKey();
            var oFormModel = this.getView().getModel("planForm");

            if (sTriggerType === "Calendar") {
                oFormModel.setProperty("/nextDueReading", "");
            } else {
                oFormModel.setProperty("/nextDueDate", "");
            }
        },

        // Save Maintenance Plan

        onSavePlan: async function () {
            var oForm = this.getView().getModel("planForm").getData();
            var oModel = this.getOwnerComponent().getModel();

            if (!oForm.planCode || !oForm.planName ||
                !oForm.equipment_ID || !oForm.intervalValue) {
                MessageBox.warning("Please fill in all required fields.");
                return;
            }

            if (isNaN(Number(oForm.intervalValue)) ||
                Number(oForm.intervalValue) <= 0) {
                MessageBox.warning("Interval value must be greater than zero.");
                return;
            }

            if (Number(oForm.leadDays) < 0) {
                MessageBox.warning("Lead days cannot be negative.");
                return;
            }

            if (oForm.triggerType === "Calendar" && !oForm.nextDueDate) {
                MessageBox.error("Please enter the next due date.");
                return;
            }

            if (
                oForm.triggerType === "Meter" &&
                (oForm.nextDueReading === "" ||
                    oForm.nextDueReading === null ||
                    isNaN(Number(oForm.nextDueReading)) ||
                    Number(oForm.nextDueReading) < 0)
            ) {
                MessageBox.error("Please enter a valid next due reading.");
                return;
            }

            var oPayload = {
                planCode: oForm.planCode.trim(),
                planName: oForm.planName.trim(),
                equipment_ID: oForm.equipment_ID,
                triggerType: oForm.triggerType,
                intervalValue: Number(oForm.intervalValue),
                leadDays: Number(oForm.leadDays || 0),
                nextDueDate: oForm.triggerType === "Calendar" ?
                    oForm.nextDueDate : null,
                nextDueReading: oForm.triggerType === "Meter" ?
                    Number(oForm.nextDueReading) : null,
                isActive: oForm.isActive
            };

            this.getView().setBusy(true);

            try {
                if (oForm.mode === "Create") {
                    var oListBinding = oModel.bindList("/MaintenancePlans");
                    var oCreatedContext = oListBinding.create(oPayload);

                    await oCreatedContext.created();

                    MessageToast.show(
                        "Maintenance plan created successfully."
                    );

                } else {
                    var oContext = this._mPlanContexts[oForm.ID];

                    if (!oContext) {
                        throw new Error("Maintenance plan context not found.");
                    }

                    await Promise.all(
                        Object.keys(oPayload).map(function (sProperty) {
                            return oContext.setProperty(
                                sProperty,
                                oPayload[sProperty]
                            );
                        })
                    );

                    MessageToast.show(
                        "Maintenance plan updated successfully."
                    );
                }

                this._oMaintenancePlanDialog.close();
                await this._loadMaintenancePlans();

            } catch (oError) {
                MessageBox.error(
                    "Unable to save maintenance plan: " + oError.message
                );
            } finally {
                this.getView().setBusy(false);
            }
        },

        // Cancel Maintenance Plan Dialog

        onCancelPlan: function () {
            if (this._oMaintenancePlanDialog) {
                this._oMaintenancePlanDialog.close();
            }
        },

        // Generate Equipment Code

        _getNextEquipmentCode: function () {
            var iMaxCode = 0;

            this._aEquipment.forEach(function (oEquipment) {
                var aMatch = (oEquipment.equipmentCode || "").match(/^EQ-(\d+)$/);

                if (aMatch) {
                    iMaxCode = Math.max(iMaxCode, Number(aMatch[1]));
                }
            });

            return "EQ-" + String(iMaxCode + 1).padStart(3, "0");
        },

        // Parent dropdown lists (first entry means "no parent")

        _setEquipmentParentOptions: function (sOwnId) {
            var aOptions = this._aEquipment.filter(function (oEquipment) {
                return oEquipment.ID !== sOwnId;
            }).map(function (oEquipment) {
                return {
                    ID: oEquipment.ID,
                    label: oEquipment.equipmentCode + " - " + oEquipment.equipmentName
                };
            });

            aOptions.unshift({ ID: "", label: "No Parent Equipment" });
            this.getView().getModel("equipment").setProperty("/parentOptions", aOptions);
        },

        _setLocationParentOptions: function (sOwnId) {
            var mParent = {};

            this._aLocations.forEach(function (oLocation) {
                mParent[oLocation.ID] = oLocation.parentLocation_ID;
            });

            // Leave out the location itself and everything below it
            var aOptions = this._aLocations.filter(function (oLocation) {
                var sId = oLocation.ID;
                var mSeen = {};

                while (sId && !mSeen[sId]) {
                    if (sId === sOwnId) {
                        return false;
                    }
                    mSeen[sId] = true;
                    sId = mParent[sId];
                }
                return true;
            }).map(function (oLocation) {
                return {
                    ID: oLocation.ID,
                    label: oLocation.locationCode + " - " + oLocation.locationName
                };
            });

            aOptions.unshift({ ID: "", label: "No Parent Location" });
            this.getView().getModel("locations").setProperty("/parentOptions", aOptions);
        },

        // Create Equipment

        onCreateEquipment: async function () {
            var oFormModel = this.getView().getModel("equipmentForm");

            try {
                await this._loadEquipment();

                this._setEquipmentParentOptions(null);

                var sEquipmentCode = this._getNextEquipmentCode();

                // Example: EQ-006 gives SN-2026-006
                var sSerialNumber = "SN-" + new Date().getFullYear() + "-" +
                    sEquipmentCode.replace("EQ-", "");

                oFormModel.setData({
                    dialogTitle: "Create Equipment",
                    ID: null,
                    equipmentCode: sEquipmentCode,
                    equipmentName: "",
                    description: "",
                    manufacturer: "",
                    serialNumber: sSerialNumber,
                    criticality: "Medium",
                    location_ID: "",
                    parentEquipment_ID: "",
                    warrantyEndDate: "",
                    meterUnit: "Hours",
                    currentReading: "",
                    mode: "Create"
                });

                var oDialog = await this._getEquipmentDialog();
                oDialog.open();

            } catch (oError) {
                MessageBox.error(
                    oError.message || "Unable to open equipment dialog."
                );
            }
        },

        // Edit Equipment

        onEditEquipment: async function (oEvent) {
            var oEquipment = oEvent.getSource()
                .getBindingContext("equipment")
                .getObject();

            var oFormModel = this.getView().getModel("equipmentForm");

            this._setEquipmentParentOptions(oEquipment.ID);

            oFormModel.setData({
                dialogTitle: "Edit Equipment",
                ID: oEquipment.ID,
                equipmentCode: oEquipment.equipmentCode,
                equipmentName: oEquipment.equipmentName,
                description: oEquipment.description || "",
                manufacturer: oEquipment.manufacturer || "",
                serialNumber: oEquipment.serialNumber || "",
                criticality: oEquipment.criticality,
                location_ID: oEquipment.location_ID,
                parentEquipment_ID: oEquipment.parentEquipment_ID || "",
                warrantyEndDate: oEquipment.warrantyEndDate || "",
                meterUnit: "Hours",
                currentReading: oEquipment.currentReading ?? "",
                mode: "Edit"
            });

            try {
                var oDialog = await this._getEquipmentDialog();
                oDialog.open();
            } catch (oError) {
                MessageBox.error(
                    oError.message || "Unable to open equipment dialog."
                );
            }
        },

        // Save Equipment

        onSaveEquipment: async function () {
            var oForm = this.getView().getModel("equipmentForm").getData();
            var oModel = this.getOwnerComponent().getModel();

            if (!oForm.equipmentCode ||
                !oForm.equipmentName ||
                !oForm.location_ID ||
                !oForm.criticality) {
                MessageBox.warning(
                    "Please fill in all required equipment fields."
                );
                return;
            }

            if (
                oForm.currentReading !== "" &&
                (isNaN(Number(oForm.currentReading)) ||
                    Number(oForm.currentReading) < 0)
            ) {
                MessageBox.warning("Current reading cannot be negative.");
                return;
            }

            if (
                oForm.parentEquipment_ID &&
                oForm.parentEquipment_ID === oForm.ID
            ) {
                MessageBox.warning("Equipment cannot be its own parent.");
                return;
            }

            var oPayload = {
                equipmentCode: oForm.equipmentCode.trim(),
                equipmentName: oForm.equipmentName.trim(),
                description: oForm.description || null,
                manufacturer: oForm.manufacturer || null,
                serialNumber: oForm.serialNumber || null,
                criticality: oForm.criticality,
                location_ID: oForm.mode === "Edit"
                    ? this._mEquipmentContexts[oForm.ID].getObject().location_ID
                    : oForm.location_ID,
                parentEquipment_ID: oForm.parentEquipment_ID || null,
                warrantyEndDate: oForm.warrantyEndDate || null,
                meterUnit: oForm.meterUnit || null,
                currentReading: oForm.currentReading !== ""
                    ? Number(oForm.currentReading)
                    : null
            };

            this.getView().setBusy(true);

            try {
                if (oForm.mode === "Create") {
                    var oListBinding = oModel.bindList("/Equipment");
                    var oCreatedContext = oListBinding.create(oPayload);

                    await oCreatedContext.created();

                    MessageToast.show("Equipment created successfully.");

                } else {
                    var oContext = this._mEquipmentContexts[oForm.ID];

                    if (!oContext) {
                        throw new Error("Equipment context not found.");
                    }

                    await Promise.all(
                        Object.keys(oPayload).map(function (sProperty) {
                            return oContext.setProperty(
                                sProperty,
                                oPayload[sProperty]
                            );
                        })
                    );

                    MessageToast.show("Equipment updated successfully.");
                }

                this._oEquipmentDialog.close();

                await this._loadEquipment();
                await this._loadMaintenancePlans();

            } catch (oError) {
                MessageBox.error(
                    "Unable to save equipment: " + oError.message
                );
            } finally {
                this.getView().setBusy(false);
            }
        },

        // Cancel Equipment Dialog

        onCancelEquipment: function () {
            if (this._oEquipmentDialog) {
                this._oEquipmentDialog.close();
            }
        },

        // Refresh

        onRefresh: function () {
            this._loadMaintenancePlans();
            this._loadEquipment();
            this._loadLocations();
        },

        // Location Dialogs

        _getLocationDialog: async function () {
            if (!this._pLocationDialog) {
                this._pLocationDialog = Fragment.load({
                    id: this.getView().getId(),
                    name: "maintanceplanner.fragments.LocationDialog",
                    controller: this
                }).then(function (oDialog) {
                    this.getView().addDependent(oDialog);
                    return oDialog;
                }.bind(this));
            }

            return this._pLocationDialog;
        },

        _getLocationManagementDialog: async function () {
            if (!this._pLocationManagementDialog) {
                this._pLocationManagementDialog = Fragment.load({
                    id: this.getView().getId(),
                    name: "maintanceplanner.fragments.LocationManagement",
                    controller: this
                }).then(function (oDialog) {
                    this.getView().addDependent(oDialog);
                    return oDialog;
                }.bind(this));
            }

            return this._pLocationManagementDialog;
        },

        onManageLocations: async function () {
            await this._loadLocations();

            var oDialog = await this._getLocationManagementDialog();
            oDialog.open();
        },

        _getNextLocationCode: function () {
            var iMaxCode = 0;

            this._aLocations.forEach(function (oLocation) {
                var aMatch = (oLocation.locationCode || "").match(/^LOC-(\d+)$/);

                if (aMatch) {
                    iMaxCode = Math.max(iMaxCode, Number(aMatch[1]));
                }
            });

            return "LOC-" + String(iMaxCode + 1).padStart(3, "0");
        },

        onCreateLocation: async function () {
            this._setLocationParentOptions(null);

            this.getView().getModel("locationForm").setData({
                dialogTitle: "Create Location",
                ID: null,
                locationCode: this._getNextLocationCode(),
                locationName: "",
                parentLocation_ID: "",
                mode: "Create"
            });

            var oDialog = await this._getLocationDialog();
            oDialog.open();
        },

        onEditLocation: async function (oEvent) {
            var oLocation = oEvent.getSource()
                .getBindingContext("locations")
                .getObject();

            this._setLocationParentOptions(oLocation.ID);

            this.getView().getModel("locationForm").setData({
                dialogTitle: "Edit Location",
                ID: oLocation.ID,
                locationCode: oLocation.locationCode,
                locationName: oLocation.locationName,
                parentLocation_ID: oLocation.parentLocation_ID || "",
                mode: "Edit"
            });

            var oDialog = await this._getLocationDialog();
            oDialog.open();
        },

        onSaveLocation: async function () {
            var oForm = this.getView().getModel("locationForm").getData();
            var oModel = this.getView().getModel();

            if (!oForm.locationName || !oForm.locationName.trim()) {
                MessageBox.warning("Enter Location Name.");
                return;
            }

            if (oForm.ID && oForm.parentLocation_ID === oForm.ID) {
                MessageBox.warning("A location cannot be its own parent.");
                return;
            }

            var oPayload = {
                locationCode: oForm.locationCode.trim(),
                locationName: oForm.locationName.trim(),
                parentLocation_ID: oForm.parentLocation_ID || null
            };

            this.getView().setBusy(true);

            try {
                if (oForm.mode === "Create") {
                    var oList = oModel.bindList("/EquipmentLocations");
                    var oContext = oList.create(oPayload);
                    await oContext.created();
                } else {
                    var oContext = this._mLocationContexts[oForm.ID];

                    if (!oContext) {
                        throw new Error("Location record not found.");
                    }

                    await Promise.all(
                        Object.keys(oPayload).map(function (sProperty) {
                            return oContext.setProperty(
                                sProperty,
                                oPayload[sProperty]
                            );
                        })
                    );
                }

                var oDialog = await this._getLocationDialog();
                oDialog.close();

                await this._loadLocations();

                MessageToast.show("Location saved successfully.");

            } catch (oError) {
                MessageBox.error(
                    oError.message || "Unable to save location."
                );
            } finally {
                this.getView().setBusy(false);
            }
        },

        onCancelLocation: async function () {
            var oDialog = await this._getLocationDialog();
            oDialog.close();
        },

        onCloseLocationManagement: async function () {
            var oDialog = await this._getLocationManagementDialog();
            oDialog.close();
        },

        // Navigation

        onNavBack: function () {
            this.getOwnerComponent().getRouter().navTo(
                "RoutePlannerDashboard"
            );
        }

    });
});