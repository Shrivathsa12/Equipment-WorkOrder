sap.ui.define(["sap/ui/core/Control"], function (Control) {
    "use strict";

    var COLORS = {
        Critical: "#cc1919", High: "#e76500", Medium: "#0070f2", Low: "#30914c",
        Open: "#e76500", Completed: "#0070f2", Closed: "#7c3aed",
        Approved: "#30914c", Pending: "#e76500",
        Submitted: "#e76500", UnderReview: "#7c3aed", Converted: "#30914c", Rejected: "#cc1919"
    };

    // ---------- DONUT ----------
    function donut(oRm, aData) {
        var iTotal = aData.reduce(function (i, d) { return i + d.count; }, 0);
        var fStart = 0;
        var aSlices = aData.map(function (d) {
            var fEnd = fStart + (iTotal ? d.count / iTotal * 100 : 0);
            var sSlice = d.color + " " + fStart + "% " + fEnd + "%";
            fStart = fEnd;
            return sSlice;
        });

        oRm.openStart("div").class("chartDonut")
            .style("background", iTotal ? "conic-gradient(" + aSlices.join(",") + ")" : "#e5eaf0")
            .openEnd();
        oRm.openStart("div").class("chartHole").openEnd().text(String(iTotal)).close("div");
        oRm.close("div");

        oRm.openStart("div").class("chartLegend").openEnd();
        aData.forEach(function (d) {
            oRm.openStart("div").class("chartLegendRow").openEnd();
            oRm.openStart("span").openEnd();
            oRm.openStart("i").style("background", d.color).openEnd().close("i");
            oRm.text(d.label);
            oRm.close("span");
            oRm.openStart("b").openEnd().text(String(d.count)).close("b");
            oRm.close("div");
        });
        oRm.close("div");
    }

    // ---------- COLUMNS ----------
    function column(oRm, aData) {
        var iMax = Math.max.apply(null, aData.map(function (d) { return d.count; }).concat(1));

        oRm.openStart("div").class("chartColumns").openEnd();
        aData.forEach(function (d) {
            oRm.openStart("div").class("chartColumn").openEnd();
            oRm.openStart("b").openEnd().text(String(d.count)).close("b");
            oRm.openStart("div")
                .style("height", Math.max(d.count / iMax * 130, 3) + "px")
                .style("background", d.color)
                .openEnd().close("div");
            oRm.openStart("span").openEnd().text(d.label).close("span");
            oRm.close("div");
        });
        oRm.close("div");
    }

    // ---------- HALF GAUGE ----------
    function gauge(oRm, iValue, iTotal, sText) {
        var iRate = iTotal ? Math.round(iValue / iTotal * 100) : 0;
        var fTurn = iRate / 2;   // a half circle is 50% of a full turn

        oRm.openStart("div").class("chartGauge").openEnd();
        oRm.openStart("div").class("chartGaugeRing")
            .style("background", "conic-gradient(from 270deg, #30914c 0% " + fTurn +
                "%, #e5eaf0 " + fTurn + "% 100%)")
            .openEnd().close("div");
        oRm.openStart("div").class("chartGaugeHole").openEnd().text(iRate + "%").close("div");
        oRm.close("div");

        oRm.openStart("div").class("insightSub").openEnd().text(sText).close("div");
    }

    // ---------- ONE CONTROL FOR ALL CHARTS ----------
    var Charts = Control.extend("managerdashboard.util.Charts", {
        metadata: {
            properties: {
                type: { type: "string", defaultValue: "donut" },  // donut, column or gauge
                data: { type: "object" },                          // donut and column
                value: { type: "int", defaultValue: 0 },            // gauge
                total: { type: "int", defaultValue: 0 },            // gauge
                text: { type: "string", defaultValue: "" }         // gauge
            }
        },

        renderer: {
            apiVersion: 2,
            render: function (oRm, oChart) {
                var aData = oChart.getData() || [];

                oRm.openStart("div", oChart).class("chartArea").openEnd();

                if (oChart.getType() === "column") {
                    column(oRm, aData);
                } else if (oChart.getType() === "gauge") {
                    gauge(oRm, oChart.getValue(), oChart.getTotal(), oChart.getText());
                } else {
                    donut(oRm, aData);
                }

                oRm.close("div");
            }
        }
    });

    // Counts rows for each category, used by the controller
    Charts.count = function (aRows, sField, aKeys) {
        return aKeys.map(function (sKey) {
            return {
                label: sKey.replace(/([a-z])([A-Z])/g, "$1 $2"),
                color: COLORS[sKey],
                count: aRows.filter(function (o) { return o[sField] === sKey; }).length
            };
        });
    };

    return Charts;
});