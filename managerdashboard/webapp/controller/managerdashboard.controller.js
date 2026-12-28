sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageBox"
], function (Controller, JSONModel, MessageBox) {
    "use strict";

    return Controller.extend("managerdashboard.controller.managerdashboard", {

        onInit: function () {
            var oManagerModel = new JSONModel({
                pendingApprovals: 0,
                approvedWorkOrders: 0,
                completedWorkOrders: 0,
                closedWorkOrders: 0,
                pendingAmount: "0",
                donutHtml: "<div></div>",
                barsHtml: "<div></div>",
                gaugeHtml: "<div></div>",
                recentApprovals: [],
                recentWorkOrders: [],
                recentClosures: []
            });

            this.getView().setModel(oManagerModel, "manager");

            // Loads on first opening and on every return to the dashboard
            this.getOwnerComponent()
                .getRouter()
                .getRoute("RouteManagerDashboard")
                .attachPatternMatched(this._loadDashboardData, this);
        },

        _loadDashboardData: async function () {
            var oModel = this.getOwnerComponent().getModel();
            var oManagerModel = this.getView().getModel("manager");

            if (!oModel) {
                MessageBox.error("OData V4 model is not configured.");
                return;
            }

            this.getView().setBusy(true);

            try {
                var oListBinding = oModel.bindList(
                    "/WorkOrders",
                    undefined,
                    undefined,
                    undefined,
                    {
                        $select: "ID,orderNumber,orderType,status,approvalStatus,estimatedCost,actualCost,modifiedAt"
                    }
                );

                var aContexts = await oListBinding.requestContexts(0, 1000);

                var aOrders = aContexts.map(function (oContext) {
                    return oContext.getObject();
                });

                aOrders.sort(function (a, b) {
                    return new Date(b.modifiedAt || 0) - new Date(a.modifiedAt || 0);
                });

                var countBy = function (sField, sValue) {
                    return aOrders.filter(function (o) {
                        return o[sField] === sValue;
                    }).length;
                };

                var iPending = countBy("approvalStatus", "Pending");
                var iApproved = countBy("approvalStatus", "Approved");
                var iRejected = countBy("approvalStatus", "Rejected");
                var iCompleted = countBy("status", "Completed");
                var iClosed = countBy("status", "Closed");
                var iOpen = aOrders.length - iCompleted - iClosed;

                var fPendingAmount = aOrders.reduce(function (fSum, o) {
                    return o.approvalStatus === "Pending" ?
                        fSum + Number(o.estimatedCost || 0) : fSum;
                }, 0);

                var aClosedOrders = aOrders.filter(function (o) {
                    return o.status === "Closed";
                });

                oManagerModel.setData({
                    pendingApprovals: iPending,
                    approvedWorkOrders: iApproved,
                    completedWorkOrders: iCompleted,
                    closedWorkOrders: iClosed,
                    pendingAmount: fPendingAmount.toLocaleString("en-IN"),
                    donutHtml: this._donut([
                        ["Open", iOpen, "#e76500"],
                        ["Completed", iCompleted, "#0070f2"],
                        ["Closed", iClosed, "#7c3aed"]
                    ]),
                    barsHtml: this._bars([
                        ["Approved", iApproved, "#30914c"],
                        ["Pending", iPending, "#e76500"],
                        ["Rejected", iRejected, "#cc1919"]
                    ]),
                    gaugeHtml: this._gauge(iApproved, iApproved + iRejected),
                    recentApprovals: aOrders.filter(function (o) {
                        return o.approvalStatus && o.approvalStatus !== "NotRequired";
                    }).slice(0, 2),
                    recentWorkOrders: aOrders.slice(0, 2),
                    recentClosures: aClosedOrders.slice(0, 2)
                });

            } catch (oError) {
                console.error("Manager Dashboard Error:", oError);

                MessageBox.error(
                    "Failed to load Manager Dashboard. Please check the CAP OData service."
                );

            } finally {
                this.getView().setBusy(false);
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
        _gauge: function (iApproved, iDecided) {
            var iRate = iDecided ? Math.round(iApproved / iDecided * 100) : 0;
            var sPath = '<path d="M 20 100 A 80 80 0 0 1 180 100" fill="none" stroke-width="28" ';

            return '<div class="chartArea"><svg width="220" height="128" viewBox="0 0 200 116">' +
                sPath + 'stroke="#e5eaf0"/>' +
                sPath + 'stroke="#30914c" pathLength="100" stroke-dasharray="' + iRate + ' 100"/>' +
                '<text x="100" y="100" text-anchor="middle" class="chartCentre">' + iRate + '%</text></svg>' +
                '<div class="insightSub">' + iApproved + ' of ' + iDecided + ' decisions approved</div></div>';
        },

        onRefresh: function () {
            this._loadDashboardData();
        },

        onDashboard: function () {
            this.getOwnerComponent().getRouter().navTo("RouteManagerDashboard");
        },

        onPendingApprovals: function () {
            this.getOwnerComponent().getRouter().navTo("PendingApproval");
        },

        onCompletedWorkOrders: function () {
            this.getOwnerComponent().getRouter().navTo("CompletedWorkOrders");
        },

        onWorkOrderClosure: function () {
            this.getOwnerComponent().getRouter().navTo("WorkOrderClosure");
        }
    });
});