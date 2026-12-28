
sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/m/MessageBox"
], function (Controller, JSONModel, Filter, FilterOperator, MessageBox) {
    "use strict";

    return Controller.extend("technicianboard.controller.technician", {

        onInit: function () {
            var oDashboardModel = new JSONModel({
                items: [],
                assigned: 0,
                inProgress: 0,
                completed: 0,
                total: 0,
                donutHtml: "<div></div>",
                barsHtml: "<div></div>",
                gaugeHtml: "<div></div>"
            });

            this.getView().setModel(oDashboardModel, "dashboard");

            this._loadWorkOrders();
        },

        onRefresh: function () {
            this._loadWorkOrders();
        },

        onNavDashboard: function () {
            var oContent = this.byId("technicianDashboardContent").getDomRef();
            if (oContent) {
                oContent.scrollTop = 0;
            }
            this._loadWorkOrders();
        },

        _loadWorkOrders: async function () {
            var oView = this.getView();
            var oModel = this.getOwnerComponent().getModel();
            var oDashboardModel = oView.getModel("dashboard");
            var oListBinding;

            oView.setBusy(true);

            try {
                oListBinding = oModel.bindList(
                    "/WorkOrders",
                    undefined,
                    undefined,
                    undefined,
                    {
                        $select: [
                            "ID",
                            "orderNumber",
                            "title",
                            "orderType",
                            "priority",
                            "status",
                            "plannedStartDate"
                        ],
                        $expand: {
                            equipment: {
                                $select: [
                                    "equipmentCode",
                                    "equipmentName"
                                ]
                            }
                        }
                    }
                );

                var aContexts = await oListBinding.requestContexts(0, 1000);

                var aWorkOrders = aContexts.map(function (oContext) {
                    return oContext.getObject();
                });

                var iAssigned = aWorkOrders.filter(function (oOrder) {
                    return oOrder.status === "Assigned" ||
                        oOrder.status === "Released";
                }).length;

                var iInProgress = aWorkOrders.filter(function (oOrder) {
                    return oOrder.status === "InProgress";
                }).length;

                var iCompleted = aWorkOrders.filter(function (oOrder) {
                    return oOrder.status === "Completed" ||
                        oOrder.status === "Closed";
                }).length;

                var countPriority = function (sPriority) {
                    return aWorkOrders.filter(function (oOrder) {
                        return oOrder.priority === sPriority;
                    }).length;
                };

                oDashboardModel.setData({
                    donutHtml: this._donut([
                        ["Assigned", iAssigned, "#0070f2"],
                        ["In Progress", iInProgress, "#e76500"],
                        ["Completed", iCompleted, "#30914c"],
                        ["Other", aWorkOrders.length - iAssigned - iInProgress - iCompleted, "#7c3aed"]
                    ]),
                    barsHtml: this._bars([
                        ["Critical", countPriority("Critical"), "#cc1919"],
                        ["High", countPriority("High"), "#e76500"],
                        ["Medium", countPriority("Medium"), "#0070f2"],
                        ["Low", countPriority("Low"), "#30914c"]
                    ]),
                    gaugeHtml: this._gauge(iCompleted, aWorkOrders.length),
                    items: aWorkOrders,
                    assigned: iAssigned,
                    inProgress: iInProgress,
                    completed: iCompleted,
                    total: aWorkOrders.length
                });

                this.onFilterWorkOrders();

            } catch (oError) {
                console.error("Failed to load technician work orders:", oError);

                MessageBox.error(
                    "Unable to load assigned work orders. Please try again."
                );

            } finally {
                if (oListBinding) {
                    oListBinding.destroy();
                }

                oView.setBusy(false);
            }
        },

        // Donut with the total in the middle and a legend below
        _donut: function (aData) {
            var iTotal = aData.reduce(function (i, d) { return i + d[1]; }, 0);
            var fStart = 0;
            var sArcs = "";
            var sLegend = "";

            aData.forEach(function (d) {
                var fShare = iTotal ? d[1] / iTotal * 100 : 0;
                sArcs += '<circle cx="80" cy="80" r="56" fill="none" stroke="' + d[2] +
                    '" stroke-width="22" pathLength="100" stroke-dasharray="' + fShare + ' ' + (100 - fShare) +
                    '" stroke-dashoffset="' + (-fStart) + '" transform="rotate(-90 80 80)"/>';
                sLegend += '<div class="chartLegendRow"><span><i style="background:' + d[2] + '"></i>' +
                    d[0] + '</span><b>' + d[1] + '</b></div>';
                fStart += fShare;
            });

            return '<div class="chartArea"><svg width="160" height="160" viewBox="0 0 160 160">' +
                '<circle cx="80" cy="80" r="56" fill="none" stroke="#e5eaf0" stroke-width="22"/>' + sArcs +
                '<text x="80" y="89" text-anchor="middle" class="chartCentre">' + iTotal + '</text></svg>' +
                '<div class="chartLegend">' + sLegend + '</div></div>';
        },

        // Vertical columns
        _bars: function (aData) {
            var iMax = Math.max.apply(null, aData.map(function (d) { return d[1]; }).concat(1));
            var sBars = aData.map(function (d) {
                return '<div class="chartColumn"><b>' + d[1] + '</b><div style="height:' +
                    Math.max(d[1] / iMax * 130, 3) + 'px;background:' + d[2] + '"></div><span>' +
                    d[0] + '</span></div>';
            }).join("");

            return '<div class="chartArea"><div class="chartColumns">' + sBars + '</div></div>';
        },

        // Half-circle gauge
        _gauge: function (iDone, iTotal) {
            var iRate = iTotal ? Math.round(iDone / iTotal * 100) : 0;
            var sPath = '<path d="M 20 100 A 80 80 0 0 1 180 100" fill="none" stroke-width="28" ';

            return '<div class="chartArea"><svg width="220" height="128" viewBox="0 0 200 116">' +
                sPath + 'stroke="#e5eaf0"/>' +
                sPath + 'stroke="#30914c" pathLength="100" stroke-dasharray="' + iRate + ' 100"/>' +
                '<text x="100" y="100" text-anchor="middle" class="chartCentre">' + iRate + '%</text></svg>' +
                '<div class="insightSub">' + iDone + ' of ' + iTotal + ' work orders completed</div></div>';
        },

        onFilterWorkOrders: function () {
            var oTable = this.byId("workOrdersTable");
            var oBinding = oTable.getBinding("items");

            if (!oBinding) {
                return;
            }

            var sSearch = this.byId("workOrderSearch").getValue().trim();
            var sStatus = this.byId("workOrderStatusFilter").getSelectedKey();

            var aFilters = [];

            if (sSearch) {
                aFilters.push(new Filter({
                    filters: [
                        new Filter("orderNumber", FilterOperator.Contains, sSearch),
                        new Filter("title", FilterOperator.Contains, sSearch),
                        new Filter("equipment/equipmentName", FilterOperator.Contains, sSearch)
                    ],
                    and: false
                }));
            }

            if (sStatus && sStatus !== "All") {
                aFilters.push(
                    new Filter("status", FilterOperator.EQ, sStatus)
                );
            }

            oBinding.filter(aFilters);
        },

        formatPriorityState: function (sPriority) {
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

        formatStatusState: function (sStatus) {
            switch (sStatus) {
                case "Completed":
                case "Closed":
                    return "Success";
                case "InProgress":
                    return "Warning";
                case "Released":
                    return "Information";
                case "Assigned":
                    return "Information";
                default:
                    return "None";
            }
        },

        onWorkOrderPress: function (oEvent) {
            var oContext = oEvent.getSource().getBindingContext("dashboard");

            if (!oContext) {
                return;
            }

            var sWorkOrderId = oContext.getProperty("ID");

            this.getOwnerComponent()
                .getRouter()
                .navTo("RouteWorkOrderDetail", {
                    workOrderId: sWorkOrderId
                });
        },

        onNavWorkOrders: function () {
            this.getOwnerComponent()
                .getRouter()
                .navTo("RouteMyWorkOrders");
        },
        onNavSparePartConsumption: function () {
            this.getOwnerComponent()
                .getRouter()
                .navTo("RouteSparePartConsumption");
        }

    });
});
