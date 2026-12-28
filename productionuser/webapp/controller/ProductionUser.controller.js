sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageToast",
    "sap/m/MessageBox"
], function (Controller, JSONModel, MessageToast, MessageBox) {
    "use strict";

    return Controller.extend("productionuser.controller.ProductionUser", {

        onInit: function () {
            var oDashboardModel = new JSONModel({
                total: 0,
                submitted: 0,
                underReview: 0,
                converted: 0,
                rejected: 0,
                recentRequests: [],
                donutHtml: "<div></div>",
                barsHtml: "<div></div>",
                gaugeHtml: "<div></div>"
            });

            this.getView().setModel(oDashboardModel, "dashboard");

            this._oDashboardRoute = this.getOwnerComponent()
                .getRouter()
                .getRoute("RouteProductionUser");

            this._oDashboardRoute.attachPatternMatched(
                this._onDashboardMatched,
                this
            );

            this._loadDashboardData();
        },

        _onDashboardMatched: function () {
            this._loadDashboardData();
        },

        _loadDashboardData: function () {
            var oModel = this.getOwnerComponent().getModel();
            var oDashboardModel = this.getView().getModel("dashboard");

            if (!oModel) {
                MessageBox.error("OData V4 model is not initialized. Please check manifest.json.");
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

            let lb = oListBinding.requestContexts(0, 1000)
            console.log(lb)

            lb.then(function (aContexts) {

                console.log(aContexts);

                var aRequests = aContexts.map(function (oContext) {
                    return oContext.getObject();
                });


                var oCounts = {
                    total: aRequests.length,
                    submitted: 0,
                    underReview: 0,
                    converted: 0,
                    rejected: 0
                };

                aRequests.forEach(function (oRequest) {
                    switch (oRequest.status) {
                        case "Submitted":
                            oCounts.submitted++;
                            break;
                        case "UnderReview":
                            oCounts.underReview++;
                            break;
                        case "Converted":
                            oCounts.converted++;
                            break;
                        case "Rejected":
                            oCounts.rejected++;
                            break;
                    }
                });

                aRequests.sort(function (a, b) {
                    return new Date(b.reportedAt) - new Date(a.reportedAt);
                });

                var countPriority = function (sPriority) {
                    return aRequests.filter(function (o) {
                        return o.priority === sPriority;
                    }).length;
                };

                oDashboardModel.setData({
                    donutHtml: this._donut([
                        ["Submitted", oCounts.submitted, "#e76500"],
                        ["Under Review", oCounts.underReview, "#7c3aed"],
                        ["Converted", oCounts.converted, "#30914c"],
                        ["Rejected", oCounts.rejected, "#cc1919"]
                    ]),
                    barsHtml: this._bars([
                        ["Critical", countPriority("Critical"), "#cc1919"],
                        ["High", countPriority("High"), "#e76500"],
                        ["Medium", countPriority("Medium"), "#0070f2"],
                        ["Low", countPriority("Low"), "#30914c"]
                    ]),
                    gaugeHtml: this._gauge(oCounts.converted, oCounts.total),
                    total: oCounts.total,
                    submitted: oCounts.submitted,
                    underReview: oCounts.underReview,
                    converted: oCounts.converted,
                    rejected: oCounts.rejected,
                    recentRequests: aRequests.slice(0, 5)
                });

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
                '<div class="insightSub">' + iDone + ' of ' + iTotal + ' requests converted</div></div>';
        },

        onRefreshDashboard: function () {
            this._loadDashboardData();
            MessageToast.show("Dashboard refreshed");
        },

        onReportBreakdown: function () {
            this.getOwnerComponent().getRouter().navTo("RouteReportBreakdown");
        },

        onMyRequests: function () {
            this.getOwnerComponent().getRouter().navTo("RouteMyRequests");
        },

        onExit: function () {
            if (this._oDashboardRoute) {
                this._oDashboardRoute.detachPatternMatched(
                    this._onDashboardMatched,
                    this
                );
            }
        }

    });
});