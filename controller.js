const { default: axios } = require("axios");
const xml2js = require('xml2js');
const { TALLY_URL } = require("./config");

const getCompanies = async (req, res) => {
    const xml = `
        <ENVELOPE>
        <HEADER>
            <VERSION>1</VERSION>
            <TALLYREQUEST>Export</TALLYREQUEST>
            <TYPE>Collection</TYPE>
            <ID>List of Companies</ID>
        </HEADER>
        <BODY>
            <DESC>
                <STATICVARIABLES>
                <SVIsSimpleCompany>No</SVIsSimpleCompany>
                </STATICVARIABLES>
                <TDL>
                    <TDLMESSAGE>
                        <COLLECTION ISMODIFY="No" ISFIXED="No" ISINITIALIZE="Yes" ISOPTION="No" ISINTERNAL="No" NAME="List of Companies">
                        
                            <TYPE>Company</TYPE>
                            <NATIVEMETHOD>Name</NATIVEMETHOD>
                        </COLLECTION>
                        <ExportHeader>EmpId:5989</ExportHeader>
                    </TDLMESSAGE>
                </TDL>
            </DESC>
        </BODY>
    </ENVELOPE>`;

    try {
        const response = await axios.post(TALLY_URL, xml, {
            headers: { 'Content-Type': 'application/xml' }
        });

        const xmlResponse = response.data;

        // Parse XML
        xml2js.parseString(xmlResponse, { explicitArray: false }, (err, result) => {
            if (err) {
                return res.status(500).json({ error: 'Failed to parse Tally XML.' });
            }

            try {

                const collection = result?.ENVELOPE?.BODY?.DATA?.COLLECTION;

                if (!collection || !collection.COMPANY) {
                    return res.json({ companies: [] });
                }

                const companyArray = Array.isArray(collection.COMPANY)
                    ? collection.COMPANY
                    : [collection.COMPANY];

                const companyList = companyArray.map(l => l.$.NAME);

                res.json({ companies: companyList });
            } catch (parseError) {
                res.status(500).json({ error: 'Invalid company list format.' });
            }
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to fetch companies from Tally.' });
    }
};

const getLedgers = async (req, res) => {
    const xml = `
      <ENVELOPE>
        <HEADER>
          <VERSION>1</VERSION>
          <TALLYREQUEST>EXPORT</TALLYREQUEST>
          <TYPE>COLLECTION</TYPE>
          <ID>Custom Ledger List</ID>
        </HEADER>
        <BODY>
          <DESC>
            <STATICVARIABLES>
              <SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT>
            </STATICVARIABLES>
            <TDL>
              <TDLMESSAGE>
                <COLLECTION NAME="Custom Ledger List">
                  <TYPE>Ledger</TYPE>
                  <NATIVEMETHOD>NAME</NATIVEMETHOD>
                  <NATIVEMETHOD>PARENT</NATIVEMETHOD>
                  <NATIVEMETHOD>OPENINGBALANCE</NATIVEMETHOD>
                  <NATIVEMETHOD>ISCOSTCENTRESON</NATIVEMETHOD>
                  <NATIVEMETHOD>ISCREDITDAYSAPP</NATIVEMETHOD>
                  <NATIVEMETHOD>MAILINGNAME</NATIVEMETHOD>
                  <NATIVEMETHOD>EMAIL</NATIVEMETHOD>
                  <NATIVEMETHOD>GSTREGISTRATIONTYPE</NATIVEMETHOD>
                  <NATIVEMETHOD>PARTYGSTIN</NATIVEMETHOD>
                  <NATIVEMETHOD>COUNTRYNAME</NATIVEMETHOD>
                  <NATIVEMETHOD>STATENAME</NATIVEMETHOD>
                </COLLECTION>
              </TDLMESSAGE>
            </TDL>
          </DESC>
        </BODY>
      </ENVELOPE>`;

    try {
        const response = await axios.post(TALLY_URL, xml, {
            headers: { "Content-Type": "application/xml" },
        });

        xml2js.parseString(response.data, { explicitArray: false }, (err, result) => {
            if (err) {
                console.error("XML Parse Error:", err);
                return res.status(500).json({ error: "Failed to parse Tally response" });
            }

            const collection = result?.ENVELOPE?.BODY?.DATA?.COLLECTION;
            const ledgers = collection?.LEDGER;

            if (!ledgers) return res.json({ ledgers: [] });

            const ledgerArray = Array.isArray(ledgers) ? ledgers : [ledgers];

            const ledgerList = ledgerArray.map((l) => ({
                name: l?.NAME || l?.$?.NAME || "",
                parent: l?.PARENT?._ || "",
                openingBalance: l?.OPENINGBALANCE?._ || "",
                costCentre: l?.ISCOSTCENTRESON?._ || "",
            }));

            res.json({ ledgers: ledgerList });
        });
    } catch (error) {
        console.error("Tally ledgers Fetch Error :", error);
        res.status(500).json({ error: "Failed to fetch ledgers from Tally" });
    }
};

const getStockItems = async (req, res) => {
    const xml = `
      <ENVELOPE>
        <HEADER>
            <VERSION>1</VERSION>
            <TALLYREQUEST>Export</TALLYREQUEST>
            <TYPE>Collection</TYPE>
            <ID>All Stock Items Detailed</ID>
        </HEADER>
        <BODY>
            <DESC>
                <STATICVARIABLES>
                    <SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT>
                </STATICVARIABLES>
                <TDL>
                    <TDLMESSAGE>
                        <COLLECTION NAME="All Stock Items Detailed">
                            <TYPE>StockItem</TYPE>
                            <FETCH>*, ClosingBalance, ClosingValue</FETCH>
                        </COLLECTION>
                    </TDLMESSAGE>
                </TDL>
            </DESC>
        </BODY>
      </ENVELOPE>`;

    try {
        const response = await axios.post(TALLY_URL, xml, {
            headers: { "Content-Type": "application/xml" },
        });

        xml2js.parseString(response.data, { explicitArray: false }, (err, result) => {
            if (err) return res.status(500).json({ error: "Failed to parse XML" });

            const items = result?.ENVELOPE?.BODY?.DATA?.COLLECTION?.STOCKITEM;
            if (!items) return res.json({ stockItems: [] });

            const array = Array.isArray(items) ? items : [items];
            const clean = (val) => (val && typeof val === "object" ? val._ || "" : val || "");

            const formatted = array.map((i) => ({
                name: i.$?.NAME || clean(i.NAME),
                parent: clean(i.PARENT),
                baseUnits: clean(i.BASEUNITS),
                openingBalance: clean(i.OPENINGBALANCE),
                openingRate: clean(i.OPENINGRATE),
                closingBalance: clean(i.CLOSINGBALANCE),
                openingValue: clean(i.OPENINGVALUE),

                // 🆕 Added Rate Fields
                rate: clean(i.RATE),
                standardPrice: clean(i.STANDARDPRICE),
                standardSellingPrice: clean(i.STANDARDSELLINGPRICE),
                lastPurchaseRate: clean(i.LASTPURCHASERATE),
            }));

            res.json({ stockItems: formatted });
        });
    } catch (err) {
        console.error("Error fetching stock items:", err);
        res.status(500).json({ error: "Failed to fetch stock items" });
    }
};

const getSalesHistory = async (req, res) => {
    const xml = `
  <ENVELOPE>
    <HEADER>
      <VERSION>1</VERSION>
      <TALLYREQUEST>Export</TALLYREQUEST>
      <TYPE>Collection</TYPE>
      <ID>SalesVouchers</ID>
    </HEADER>
    <BODY>
      <DESC>
        <STATICVARIABLES>
          <VOUCHERTYPENAME>Sales</VOUCHERTYPENAME>
          <SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT>
        </STATICVARIABLES>
        <TDL>
          <TDLMESSAGE>
            <COLLECTION NAME="SalesVouchers" ISMODIFY="No">
              <TYPE>Voucher</TYPE>
              <CHILDOF>$$VchType:Sales</CHILDOF>
              <BELONGSTO>Yes</BELONGSTO>
              <NATIVEMETHOD>DATE</NATIVEMETHOD>
              <NATIVEMETHOD>VOUCHERNUMBER</NATIVEMETHOD>
              <NATIVEMETHOD>PARTYLEDGERNAME</NATIVEMETHOD>
              <NATIVEMETHOD>VOUCHERTYPENAME</NATIVEMETHOD>
              <NATIVEMETHOD>NARRATION</NATIVEMETHOD>
              <NATIVEMETHOD>ALLINVENTORYENTRIES.LIST</NATIVEMETHOD>
            </COLLECTION>
          </TDLMESSAGE>
        </TDL>
      </DESC>
    </BODY>
  </ENVELOPE>
  `;

    try {
        const response = await axios.post(TALLY_URL, xml, {
            headers: { "Content-Type": "application/xml" },
        });

        xml2js.parseString(response.data, { explicitArray: false }, (err, result) => {
            if (err) {
                console.error("Parse error:", err);
                return res.status(500).json({ error: "Failed to parse Tally response" });
            }

            const vouchers =
                result?.ENVELOPE?.BODY?.DATA?.COLLECTION?.VOUCHER || [];

            const array = Array.isArray(vouchers) ? vouchers : [vouchers];

            const clean = (val) =>
                val && typeof val === "object" ? val._ || "" : val || "";

            const formatted = array
                .filter((v) => clean(v.DATE))
                .filter((v) => clean(v.VOUCHERTYPENAME) === "Sales")
                .map((v) => ({
                    date: clean(v.DATE),
                    voucherNumber: clean(v.VOUCHERNUMBER),
                    type: v?.$?.VCHTYPE,
                    orderNo: clean(v.REFERENCE),
                    voucherType: clean(v.VOUCHERTYPENAME),
                    partyName: clean(v.PARTYLEDGERNAME),
                    narration: clean(v.NARRATION),
                    items: Array.isArray(v["INVENTORYENTRIES.LIST"])
                        ? v["INVENTORYENTRIES.LIST"].map((i) => ({
                            stockItem: clean(i.STOCKITEMNAME),
                            quantity: clean(i.ACTUALQTY),
                            rate: clean(i.RATE),
                            amount: clean(i.AMOUNT),
                        }))
                        : v["INVENTORYENTRIES.LIST"]
                            ? [
                                {
                                    stockItem: clean(v["INVENTORYENTRIES.LIST"].STOCKITEMNAME),
                                    quantity: clean(v["INVENTORYENTRIES.LIST"].ACTUALQTY),
                                    rate: clean(v["INVENTORYENTRIES.LIST"].RATE),
                                    amount: clean(v["INVENTORYENTRIES.LIST"].AMOUNT),
                                },
                            ]
                            : [],
                }));

            res.json({ sales: formatted });
        });
    } catch (error) {
        console.error("Error fetching sales history:", error.message);
        res.status(500).json({ error: "Failed to fetch sales history from Tally" });
    }
};

const getSalesSummary = async (req, res) => {
    const { from, to, stockItem, godown, search } = req.query;

    const formatDate = (d) => d?.replace(/-/g, "") || "";

    const xml = `
  <ENVELOPE>
    <HEADER>
      <VERSION>1</VERSION>
      <TALLYREQUEST>Export</TALLYREQUEST>
      <TYPE>Data</TYPE>
      <ID>Stock Summary</ID>
    </HEADER>
    <BODY>
      <DESC>
        <STATICVARIABLES>
          <SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT>
          ${from ? `<SVFROMDATE>${formatDate(from)}</SVFROMDATE>` : ""}
          ${to ? `<SVTODATE>${formatDate(to)}</SVTODATE>` : ""}
          ${stockItem ? `<STOCKITEMNAME>${stockItem}</STOCKITEMNAME>` : ""}
          ${godown ? `<GODOWNNAME>${godown}</GODOWNNAME>` : ""}
        </STATICVARIABLES>
      </DESC>
    </BODY>
  </ENVELOPE>`;

    try {
        const response = await axios.post(TALLY_URL, xml, {
            headers: { "Content-Type": "application/xml" },
        });

        xml2js.parseString(
            response.data,
            { explicitArray: false },
            (err, result) => {
                if (err) return res.status(500).json({ error: "XML parse failure" });

                const envelope = result?.ENVELOPE;
                if (!envelope) return res.json({ stock: [] });

                // Extract arrays
                const namesArr = Array.isArray(envelope.DSPACCNAME)
                    ? envelope.DSPACCNAME
                    : [envelope.DSPACCNAME];

                const infoArr = Array.isArray(envelope.DSPSTKINFO)
                    ? envelope.DSPSTKINFO
                    : [envelope.DSPSTKINFO];

                // Create merge list
                const stock = namesArr.map((row, idx) => {
                    const stk = infoArr[idx]?.DSPSTKCL || {};
                    return {
                        name: row?.DSPDISPNAME || "",
                        qty: stk?.DSPCLQTY || "",
                        rate: stk?.DSPCLRATE || "",
                        value: stk?.DSPCLAMTA || "",
                    };
                });

                // ⭐ Apply search filter
                let final = stock;

                if (search) {
                    final = stock.filter((s) =>
                        s.name.toLowerCase().includes(search.toLowerCase())
                    );
                }

                return res.json({ stock: final });
            }
        );
    } catch (err) {
        console.log("Stock API error:", err.message);
        res.status(500).json({ error: "Failed to fetch stock summary" });
    }
};

const getProfitLoss = async (req, res) => {
    const { fromDate, toDate } = req.query;

    const from = fromDate || "20240401";
    const to = toDate || "20250331";

    const xml = `
  <ENVELOPE>
    <HEADER>
      <VERSION>1</VERSION>
      <TALLYREQUEST>EXPORT</TALLYREQUEST>
      <TYPE>DATA</TYPE>
      <ID>ProfitAndLoss</ID>
    </HEADER>
    <BODY>
      <DESC>
        <STATICVARIABLES>
          <SVFROMDATE>${from}</SVFROMDATE>
          <SVTODATE>${to}</SVTODATE>
          <SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT>
        </STATICVARIABLES>
      </DESC>
    </BODY>
  </ENVELOPE>`;

    try {
        const response = await axios.post(TALLY_URL, xml, {
            headers: { "Content-Type": "application/xml" },
        });

        const xmlResponse = response.data;

        xml2js.parseString(xmlResponse, { explicitArray: false }, (err, result) => {
            if (err) return res.status(500).json({ error: "XML parsing failed" });

            const names = result?.ENVELOPE?.DSPACCNAME;
            const amts = result?.ENVELOPE?.PLAMT;

            if (!names || !amts) return res.json({ profitLoss: [] });

            const nameArr = Array.isArray(names) ? names : [names];
            const amtArr = Array.isArray(amts) ? amts : [amts];

            const profitLoss = nameArr.map((n, i) => ({
                account: n?.DSPDISPNAME || "",
                subAmount: amtArr[i]?.PLSUBAMT || "",
                mainAmount: amtArr[i]?.BSMAINAMT || "",
            }));

            // Calculate totals
            const total = profitLoss.reduce(
                (acc, r) => acc + (parseFloat(r.subAmount || r.mainAmount || 0) || 0),
                0
            );

            res.json({
                fromDate: from,
                toDate: to,
                total,
                profitLoss,
            });
        });
    } catch (err) {
        console.error("Error fetching P&L:", err.message);
        res.status(500).json({ error: "Failed to fetch P&L from Tally" });
    }
};

const getPurchaseHistory = async (req, res) => {

    const xml = `
  <ENVELOPE>
    <HEADER>
      <VERSION>1</VERSION>
      <TALLYREQUEST>Export</TALLYREQUEST>
      <TYPE>Collection</TYPE>
      <ID>PurchaseVouchers</ID>
    </HEADER>
    <BODY>
      <DESC>
        <STATICVARIABLES>
          <VOUCHERTYPENAME>Purchase</VOUCHERTYPENAME>
          <SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT>
        </STATICVARIABLES>
        <TDL>
          <TDLMESSAGE>
            <COLLECTION NAME="PurchaseVouchers" ISMODIFY="No">
              <TYPE>Voucher</TYPE>
              <CHILDOF>$$VchType:Purchase</CHILDOF>
              <BELONGSTO>Yes</BELONGSTO>
              <NATIVEMETHOD>DATE</NATIVEMETHOD>
              <NATIVEMETHOD>VOUCHERNUMBER</NATIVEMETHOD>
              <NATIVEMETHOD>PARTYLEDGERNAME</NATIVEMETHOD>
              <NATIVEMETHOD>VOUCHERTYPENAME</NATIVEMETHOD>
              <NATIVEMETHOD>NARRATION</NATIVEMETHOD>
              <NATIVEMETHOD>ALLINVENTORYENTRIES.LIST</NATIVEMETHOD>
            </COLLECTION>
          </TDLMESSAGE>
        </TDL>
      </DESC>
    </BODY>
  </ENVELOPE>`;

    try {
        const response = await axios.post(TALLY_URL, xml, {
            headers: { "Content-Type": "application/xml" },
        });

        xml2js.parseString(response.data, { explicitArray: false }, (err, result) => {
            if (err) {
                console.error("Parse error:", err);
                return res.status(500).json({ error: "Failed to parse Tally response" });
            }

            const vouchers =
                result?.ENVELOPE?.BODY?.DATA?.COLLECTION?.VOUCHER || [];

            const array = Array.isArray(vouchers) ? vouchers : [vouchers];

            const clean = (val) =>
                val && typeof val === "object" ? val._ || "" : val || "";

            const formatted = array
                .filter((v) => clean(v.DATE))
                .filter((v) => clean(v.VOUCHERTYPENAME) == 'Purchase Order')
                .map((v) => ({
                    date: clean(v.DATE),
                    type: v?.$?.VCHTYPE,
                    voucherNumber: clean(v.VOUCHERNUMBER),
                    orderNo: clean(v.REFERENCE),
                    challanNo: clean(v.REFERENCE),
                    voucherType: clean(v.VOUCHERTYPENAME),
                    partyName: clean(v.PARTYLEDGERNAME),
                    narration: clean(v.NARRATION),
                    isInvoice: clean(v.ISINVOICE),
                    items: Array.isArray(v["INVENTORYENTRIES.LIST"])
                        ? v["INVENTORYENTRIES.LIST"].map((i) => ({
                            stockItem: clean(i.STOCKITEMNAME),
                            quantity: clean(i.ACTUALQTY),
                            rate: clean(i.RATE),
                            amount: clean(i.AMOUNT),
                            orderNo: clean(i['BATCHALLOCATIONS.LIST'].ORDERNO),
                            godown: clean(i['BATCHALLOCATIONS.LIST'].GODOWNNAME),
                            trackingNo: clean(i['BATCHALLOCATIONS.LIST'].TRACKINGNUMBER),
                        }))
                        : v["INVENTORYENTRIES.LIST"]
                            ? [
                                {
                                    stockItem: clean(v["INVENTORYENTRIES.LIST"].STOCKITEMNAME),
                                    quantity: clean(v["INVENTORYENTRIES.LIST"].ACTUALQTY),
                                    rate: clean(v["INVENTORYENTRIES.LIST"].RATE),
                                    amount: clean(v["INVENTORYENTRIES.LIST"].AMOUNT),
                                },
                            ]
                            : [],
                }));

            res.json({ purchases: formatted, data: result?.ENVELOPE?.BODY?.DATA?.COLLECTION?.VOUCHER });
        });
    } catch (error) {
        console.error("Error fetching purchase history:", error.message);
        res.status(500).json({ error: "Failed to fetch purchase history from Tally" });
    }
};

const createPurchase = async (req, res) => {
    const { supplier, date, voucherNo, narration, items, purchaseLedger, total } = req.body;

    if (!supplier || !date || !voucherNo || !items?.length) {
        return res.status(400).json({ error: "Missing required fields" });
    }

    // 🧠 Convert date to Tally format: YYYYMMDD
    const tallyDate = date.replaceAll("-", "");

    const inventoryXML = items
        .map(
            (it) => `
            <INVENTORYENTRIES.LIST>
                <STOCKITEMNAME>${it.itemName}</STOCKITEMNAME>
                <ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE>
                <ISLASTDEEMEDPOSITIVE>Yes</ISLASTDEEMEDPOSITIVE>
                <ISAUTONEGATE>No</ISAUTONEGATE>
                <ISSCRAP>No</ISSCRAP>
                <RATE>${it.rate?.toFixed(2)}/PCS</RATE>
                <AMOUNT>-${it.amount.toFixed(2)}</AMOUNT>
                <ACTUALQTY>${it.quantity} PCS</ACTUALQTY>
                <BILLEDQTY>${it.quantity} PCS</BILLEDQTY>
                <BATCHALLOCATIONS.LIST>
                    <GODOWNNAME>Main Location</GODOWNNAME>
                    <DESTINATIONGODOWNNAME>Main Location</DESTINATIONGODOWNNAME>
                    <ORDERTYPE>Default</ORDERTYPE>
                    <ORDERNO>${voucherNo}</ORDERNO>
                    <DYNAMICCSTISCLEARED>No</DYNAMICCSTISCLEARED>
                    <AMOUNT>-${it.amount.toFixed(2)}</AMOUNT>
                    <ACTUALQTY> ${it.quantity} PCS</ACTUALQTY>
                    <BILLEDQTY> ${it.quantity} PCS</BILLEDQTY>
                    <ORDERDUEDATE JD="45747" P="1-Apr-2025">1-Apr-2025</ORDERDUEDATE>
                </BATCHALLOCATIONS.LIST>
                <ACCOUNTINGALLOCATIONS.LIST>
                    <LEDGERNAME>${purchaseLedger}</LEDGERNAME>
                    <ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE>
                    <LEDGERFROMITEM>No</LEDGERFROMITEM>
                    <ISPARTYLEDGER>No</ISPARTYLEDGER>
                    <ISLASTDEEMEDPOSITIVE>Yes</ISLASTDEEMEDPOSITIVE>
                    <ISCAPVATNOTCLAIMED>No</ISCAPVATNOTCLAIMED>
                    <AMOUNT>-${it.amount.toFixed(2)}</AMOUNT>
                </ACCOUNTINGALLOCATIONS.LIST>
            </INVENTORYENTRIES.LIST>
        `
        )
        .join("");

    // 🏗️ Build XML
    const xml = `
  <ENVELOPE>
    <HEADER>
        <TALLYREQUEST>Import Data</TALLYREQUEST>
    </HEADER>
    <BODY>
        <IMPORTDATA>
            <REQUESTDESC>
                <REPORTNAME>Vouchers</REPORTNAME>
                <STATICVARIABLES>
                    <SVCURRENTCOMPANY>Witty Company</SVCURRENTCOMPANY>
                </STATICVARIABLES>
            </REQUESTDESC>
            <REQUESTDATA>
                <TALLYMESSAGE>
                    <VOUCHER VCHTYPE="Purchase Order" ACTION="Create" OBJVIEW="Invoice Voucher View">
                        <BASICBUYERADDRESS.LIST TYPE="String">
                            <BASICBUYERADDRESS>Ahmedabad</BASICBUYERADDRESS>
                        </BASICBUYERADDRESS.LIST>
                        <DATE>${tallyDate}</DATE>
                        <VATDEALERTYPE>Unregistered</VATDEALERTYPE>
                        <STATENAME>Gujarat</STATENAME>
                        <NARRATION>${narration}</NARRATION>
                        <COUNTRYOFRESIDENCE>India</COUNTRYOFRESIDENCE>
                        <NATUREOFSALES>Not Applicable</NATUREOFSALES>
                        <PLACEOFSUPPLY>Gujarat</PLACEOFSUPPLY>
                        <PARTYNAME>${supplier}</PARTYNAME>
                        <PARTYLEDGERNAME>${supplier}</PARTYLEDGERNAME>
                        <VOUCHERTYPENAME>Purchase Order</VOUCHERTYPENAME>
                        <REFERENCE>${voucherNo}</REFERENCE>
                        <VOUCHERNUMBER>7</VOUCHERNUMBER>
                        <BASICBASEPARTYNAME>${supplier}</BASICBASEPARTYNAME>
                        <PERSISTEDVIEW>Invoice Voucher View</PERSISTEDVIEW>
                        <BASICBUYERNAME>Witty Company</BASICBUYERNAME>
                        <CONSIGNEESTATENAME>Gujarat</CONSIGNEESTATENAME>
                        <DIFFACTUALQTY>No</DIFFACTUALQTY>
                        <ASORIGINAL>No</ASORIGINAL>
                        <FORJOBCOSTING>No</FORJOBCOSTING>
                        <ISOPTIONAL>No</ISOPTIONAL>
                        <EFFECTIVEDATE>20250401</EFFECTIVEDATE>
                        <USEFOREXCISE>No</USEFOREXCISE>
                        <USEFORINTEREST>No</USEFORINTEREST>
                        <USEFORGAINLOSS>No</USEFORGAINLOSS>
                        <USEFORGODOWNTRANSFER>No</USEFORGODOWNTRANSFER>
                        <USEFORCOMPOUND>No</USEFORCOMPOUND>
                        <USEFORSERVICETAX>No</USEFORSERVICETAX>
                        <ISDELETED>No</ISDELETED>
                        <ISONHOLD>No</ISONHOLD>
                        <EXCISETAXOVERRIDE>No</EXCISETAXOVERRIDE>
                        <IGNOREPOSVALIDATION>No</IGNOREPOSVALIDATION>
                        <ISTDSOVERRIDDEN>No</ISTDSOVERRIDDEN>
                        <ISTCSOVERRIDDEN>No</ISTCSOVERRIDDEN>
                        <ISVATOVERRIDDEN>No</ISVATOVERRIDDEN>
                        <ISSERVICETAXOVERRIDDEN>No</ISSERVICETAXOVERRIDDEN>
                        <ISEXCISEOVERRIDDEN>No</ISEXCISEOVERRIDDEN>
                        <ISGSTOVERRIDDEN>No</ISGSTOVERRIDDEN>
                        <IGNOREGSTINVALIDATION>No</IGNOREGSTINVALIDATION>
                        <ISCANCELLED>No</ISCANCELLED>
                        <HASCASHFLOW>No</HASCASHFLOW>
                        <ISPOSTDATED>No</ISPOSTDATED>
                        <USETRACKINGNUMBER>No</USETRACKINGNUMBER>
                        <ISINVOICE>No</ISINVOICE>
                        <MFGJOURNAL>No</MFGJOURNAL>
                        <HASDISCOUNTS>No</HASDISCOUNTS>
                        <ASPAYSLIP>No</ASPAYSLIP>
                        <ISCOSTCENTRE>No</ISCOSTCENTRE>
                        <ISSTXNONREALIZEDVCH>No</ISSTXNONREALIZEDVCH>
                        <ISBLANKCHEQUE>No</ISBLANKCHEQUE>
                        <ISVOID>No</ISVOID>
                        <ORDERLINESTATUS>No</ORDERLINESTATUS>
                        <ISVATDUTYPAID>Yes</ISVATDUTYPAID>
                        <CURRPARTYLEDGERNAME>${supplier}</CURRPARTYLEDGERNAME>
                        <CURRBASICBUYERNAME>Witty Company</CURRBASICBUYERNAME>
                        <CURRPARTYNAME>${supplier}</CURRPARTYNAME>
                        <CURRSTATENAME>Gujarat</CURRSTATENAME>
                        ${inventoryXML}
                        <LEDGERENTRIES.LIST>
                            <LEDGERNAME>${supplier}</LEDGERNAME>
                            <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
                            <LEDGERFROMITEM>No</LEDGERFROMITEM>
                            <ISPARTYLEDGER>No</ISPARTYLEDGER>
                            <ISLASTDEEMEDPOSITIVE>No</ISLASTDEEMEDPOSITIVE>
                            <ISCAPVATNOTCLAIMED>No</ISCAPVATNOTCLAIMED>
                            <AMOUNT>${total.toFixed(2)}</AMOUNT>
                            <BILLALLOCATIONS.LIST>
                                <NAME>7</NAME>
                                <BILLTYPE>New Ref</BILLTYPE>
                                <AMOUNT>${total.toFixed(2)}</AMOUNT>
                            </BILLALLOCATIONS.LIST>
                        </LEDGERENTRIES.LIST>
                    </VOUCHER>
                </TALLYMESSAGE>
            </REQUESTDATA>
        </IMPORTDATA>
    </BODY>
</ENVELOPE>
  `;
  

    try {

        console.log(xml)

        const response = await axios.post(TALLY_URL, xml, {
            headers: { "Content-Type": "application/xml" },
        });
        
        
        // parse Tally response
        xml2js.parseString(response.data, { explicitArray: false }, (err, result) => {
            if (err) return res.status(500).json({ error: "Invalid Tally response" });
            const status =
                result?.RESPONSE?.CREATED || "0";
            if (status === "1") {
                res.json({ success: true, message: "Purchase created successfully in Tally" });
            } else {
                console.log("Tally response:", result);
                res.status(400).json({ error: "Failed to create Purchase in Tally" });
            }
        });
    } catch (error) {
        console.error("Tally Purchase Error:", error.message);
        res.status(500).json({ error: "Failed to send data to Tally" });
    }
};

const getDayBook = async (req, res) => {
    const { from, to, voucherType } = req.query;

    const formatDate = (d) => d?.replace(/-/g, "") || "";

    const xml = `
  <ENVELOPE>
    <HEADER>
      <VERSION>1</VERSION>
      <TALLYREQUEST>Export</TALLYREQUEST>
      <TYPE>Data</TYPE>
      <ID>Day Book</ID>
    </HEADER>
    <BODY>
      <DESC>
        <STATICVARIABLES>
          <SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT>
          ${from ? `<SVFROMDATE>${formatDate(from)}</SVFROMDATE>` : ""}
          ${to ? `<SVTODATE>${formatDate(to)}</SVTODATE>` : ""}
        </STATICVARIABLES>
      </DESC>
    </BODY>
  </ENVELOPE>`;

    try {
        const response = await axios.post(TALLY_URL, xml, {
            headers: { "Content-Type": "application/xml" },
        });

        const xmlData = response.data;

        xml2js.parseString(xmlData, { explicitArray: false }, (err, result) => {
            if (err) {
                console.error("XML Parse Error:", err);
                return res.status(500).json({ error: "Failed to parse Tally XML response" });
            }

            const vouchers = result?.ENVELOPE?.BODY?.DATA?.TALLYMESSAGE;

            if (!vouchers) {
                return res.json({ dayBook: [] });
            }

            const array = Array.isArray(vouchers) ? vouchers : [vouchers];

            const dayBook = array
                .map((v, index) => {
                    const voucher = v?.VOUCHER || {};
                    const clean = (val) =>
                        val && typeof val === "object" ? val._ || "" : val || "";
                    if (!clean(voucher.DATE)) return null;
                    let amount = 0;
                    const ledgerEntries = voucher["LEDGERENTRIES.LIST"] || voucher["ALLLEDGERENTRIES.LIST"];
                    if (ledgerEntries) {
                        const entries = Array.isArray(ledgerEntries)
                            ? ledgerEntries
                            : [ledgerEntries];

                        // Sum up all absolute amounts
                        amount = entries.reduce((sum, entry) => {
                            const cleanVal = (v) =>
                                v && typeof v === "object" ? v._ || "" : v || "";

                            // 1️⃣ Normal AMOUNT
                            let val = parseFloat(cleanVal(entry.AMOUNT)) || 0;

                            // 2️⃣ BANK ALLOCATIONS amount
                            if (entry["ALLLEDGERENTRIES.LIST"]) {
                                const bank = entry["ALLLEDGERENTRIES.LIST"];
                                const bankAmt = parseFloat(cleanVal(bank.AMOUNT)) || 0;
                                if (bankAmt !== 0) val = bankAmt;
                            }

                            // 3️⃣ BILL ALLOCATIONS amount (for adjustments)
                            if (entry["ALLLEDGERENTRIES.LIST"]) {
                                const bill = entry["ALLLEDGERENTRIES.LIST"];
                                const billAmt = parseFloat(cleanVal(bill.AMOUNT)) || 0;
                                if (billAmt !== 0) val = billAmt;
                            }

                            return sum + Math.abs(val);
                        }, 0);
                    }

                    return {
                        date: clean(voucher.DATE),
                        voucherType: clean(voucher.VOUCHERTYPENAME),
                        voucherNumber: clean(voucher.VOUCHERNUMBER),
                        narration: clean(voucher.NARRATION),
                        partyName: clean(
                            voucher.PARTYNAME ||
                            voucher.BASICBASEPARTYNAME ||
                            voucher.PARTYLEDGERNAME
                        ),
                        amount: amount.toFixed(2),
                        guid: clean(voucher.GUID),
                    };
                })
                // 🚫 Filter out null or empty records
                .filter(Boolean);

            let filteredDayBook = dayBook;

            if (voucherType && voucherType !== "All") {
                filteredDayBook = dayBook.filter(
                    (v) => v.voucherType?.toLowerCase() === voucherType.toLowerCase()
                );
            }

            res.json({ dayBook: filteredDayBook, array });
        });
    } catch (error) {
        console.error("Error fetching day book:", error.message);
        res.status(500).json({ error: "Failed to fetch day book from Tally." });
    }
};

const getTrialBalance = async (req, res) => {
    const xml = `
     <ENVELOPE>
       <HEADER>
         <VERSION>1</VERSION>
         <TALLYREQUEST>Export</TALLYREQUEST>
         <TYPE>Data</TYPE>
         <ID>Trial Balance</ID>
       </HEADER>
       <BODY>
         <DESC>
           <STATICVARIABLES>
             <SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT>
           </STATICVARIABLES>
         </DESC>
       </BODY>
     </ENVELOPE>`;

    try {
        const response = await axios.post(TALLY_URL, xml, {
            headers: { "Content-Type": "application/xml" },
        });

        const xmlData = response.data;

        xml2js.parseString(xmlData, { explicitArray: false }, (err, result) => {
            if (err) return res.status(500).json({ error: "XML parsing failed" });

            const envelope = result?.ENVELOPE;
            if (!envelope) return res.json({ trialBalance: [] });

            // Extract all nodes
            const names = Array.isArray(envelope.DSPACCNAME)
                ? envelope.DSPACCNAME
                : [envelope.DSPACCNAME];

            const infos = Array.isArray(envelope.DSPACCINFO)
                ? envelope.DSPACCINFO
                : [envelope.DSPACCINFO];

            // Pair each name with its info (Tally always returns them in order)
            const trialBalance = names.map((n, i) => {
                const name = n?.DSPDISPNAME || "";
                const debit =
                    infos[i]?.DSPCLDRAMT?.DSPCLDRAMTA || "0";
                const credit =
                    infos[i]?.DSPCLCRAMT?.DSPCLCRAMTA || "0";

                return {
                    ledgerName: name,
                    debitAmount: debit,
                    creditAmount: credit,
                };
            });

            res.json({ trialBalance });
        });
    } catch (error) {
        console.error("Error fetching trial balance:", error.message);
        res.status(500).json({ error: "Failed to fetch trial balance from Tally." });
    }
};

const createGroup = async (req, res) => {
    const { name, parent } = req.body;

    if (!name) {
        return res.status(400).json({ error: "Group name is required" });
    }

    const xml = `
  <ENVELOPE>
    <HEADER>
      <TALLYREQUEST>Import Data</TALLYREQUEST>
    </HEADER>
    <BODY>
      <IMPORTDATA>
        <REQUESTDESC>
          <REPORTNAME>All Masters</REPORTNAME>
        </REQUESTDESC>
        <REQUESTDATA>
          <TALLYMESSAGE xmlns:UDF="TallyUDF">
            <GROUP NAME="${name}" RESERVEDNAME="">
              <NAME.LIST>
                <NAME>${name}</NAME>
              </NAME.LIST>
            </GROUP>
          </TALLYMESSAGE>
        </REQUESTDATA>
      </IMPORTDATA>
    </BODY>
  </ENVELOPE>`;

    try {
        const response = await axios.post(TALLY_URL, xml, {
            headers: { "Content-Type": "application/xml" },
        });

        // Check Tally response for success or error
        if (response.data.includes("<LINEERROR>")) {
            const errorMatch = response.data.match(/<LINEERROR>(.*?)<\/LINEERROR>/);
            const errorMsg = errorMatch ? errorMatch[1] : "Unknown error from Tally";
            return res.status(400).json({ status: "error", message: errorMsg });
        }

        res.json({ status: "success", message: "Group created successfully!" });
    } catch (error) {
        console.error("Create group failed:", error.message);
        res.status(500).json({ error: "Failed to create group" });
    }
};

const deleteEmloyee = async (req, res) => {
    const { name } = req.body;

    if (!name) {
        return res.status(400).json({ error: "Employee name is required." });
    }

    const xml = `
  <ENVELOPE>
    <HEADER>
      <TALLYREQUEST>Import Data</TALLYREQUEST>
    </HEADER>
    <BODY>
      <IMPORTDATA>
        <REQUESTDESC>
          <REPORTNAME>All Masters</REPORTNAME>
        </REQUESTDESC>
        <REQUESTDATA>
          <TALLYMESSAGE>
            <CostCenter NAME="${name}" ACTION="Delete">
              <NAME>${name}</NAME>
            </CostCenter>
          </TALLYMESSAGE>
        </REQUESTDATA>
      </IMPORTDATA>
    </BODY>
  </ENVELOPE>`;

    try {
        const response = await axios.post(TALLY_URL, xml, {
            headers: { "Content-Type": "application/xml" },
        });

        const xmlResponse = response.data;

        // Parse XML response from Tally
        xml2js.parseString(xmlResponse, { explicitArray: false }, (err, result) => {
            if (err) {
                console.error("XML Parse Error:", err);
                return res.status(500).json({ error: "Failed to parse Tally XML." });
            }

            const created = result?.RESPONSE?.CREATED || "0";
            const altered = result?.RESPONSE?.ALTERED || "0";
            const deleted = result?.RESPONSE?.DELETED || "0";
            const errors = result?.RESPONSE?.ERRORS || "0";

            if (deleted === "1" && errors === "0") {
                return res.json({ message: `Employee "${name}" deleted successfully.` });
            } else {
                return res.json({
                    message: `Tally Response: Created=${created}, Altered=${altered}, Deleted=${deleted}, Errors=${errors}`,
                });
            }
        });
    } catch (error) {
        console.error("Tally Connection Error:", error);
        res.status(500).json({ error: "Failed to delete employee in Tally." });
    }
};

const getEmployees = async (req, res) => {
    const xml = `
  <ENVELOPE>
    <HEADER>
      <VERSION>1</VERSION>
      <TALLYREQUEST>EXPORT</TALLYREQUEST>
      <TYPE>COLLECTION</TYPE>
      <ID>List of Employees</ID>
    </HEADER>
    <BODY>
      <DESC>
        <STATICVARIABLES>
          <SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT>
        </STATICVARIABLES>
        <TDL>
          <TDLMESSAGE>
            <COLLECTION NAME="List of Employees" ISMODIFY="No">
              <TYPE>CostCenter</TYPE>
              <FETCH>Name,Parent,EmployeeCategory,DateOfJoining,Designation,Email,PhoneNumber,Address,Gender</FETCH>
            </COLLECTION>
          </TDLMESSAGE>
        </TDL>
      </DESC>
    </BODY>
  </ENVELOPE>`;

    try {
        const response = await axios.post(TALLY_URL, xml, {
            headers: { "Content-Type": "application/xml" },
        });

        const xmlResponse = response.data;

        xml2js.parseString(xmlResponse, { explicitArray: false }, (err, result) => {
            if (err) {
                console.error("XML Parse Error:", err);
                return res.status(500).json({ error: "Failed to parse XML from Tally" });
            }

            try {
                const collection = result?.ENVELOPE?.BODY?.DATA?.COLLECTION;

                if (!collection || !collection.COSTCENTRE) {
                    return res.json({ employees: [] });
                }

                const empArray = Array.isArray(collection.COSTCENTRE)
                    ? collection.COSTCENTRE
                    : [collection.COSTCENTRE];

                const empList = empArray.map((e) => ({
                    name: e?.$.NAME || "",
                    parent: e?.PARENT?._ || "",
                    category: e?.EMPLOYEECATEGORY || "",
                    joiningDate: e?.DATEOFJOINING || "",
                    designation: e?.DESIGNATION || "",
                    email: e?.EMAIL || "",
                    phone: e?.PHONENUMBER || "",
                    gender: e?.GENDER || "",
                    address: e?.ADDRESS || "",
                }));

                res.json({ employees: empList });
            } catch (parseError) {
                console.error("Parse Structure Error:", parseError);
                res.status(500).json({ error: "Invalid Employee data format." });
            }
        });
    } catch (error) {
        console.error("Tally Connection Error:", error);
        res.status(500).json({ error: "Failed to fetch Employees from Tally." });
    }
};

const getEmployeeGroups = async (req, res) => {
    const xml = `
  <ENVELOPE>
    <HEADER>
      <VERSION>1</VERSION>
      <TALLYREQUEST>Export</TALLYREQUEST>
      <TYPE>Collection</TYPE>
      <ID>List of Employee Groups</ID>
    </HEADER>
    <BODY>
      <DESC>
        <STATICVARIABLES>
          <SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT>
        </STATICVARIABLES>
        <TDL>
          <TDLMESSAGE>
            <COLLECTION NAME="List of Employee Groups" ISINITIALIZE="Yes">
              <TYPE>CostCategory</TYPE>
              <NATIVEMETHOD>NAME</NATIVEMETHOD>
              <NATIVEMETHOD>PARENT</NATIVEMETHOD>
            </COLLECTION>
          </TDLMESSAGE>
        </TDL>
      </DESC>
    </BODY>
  </ENVELOPE>`;

    try {
        const response = await axios.post(TALLY_URL, xml, {
            headers: { "Content-Type": "application/xml" },
        });

        const xmlResponse = response.data;

        xml2js.parseString(xmlResponse, { explicitArray: false }, (err, result) => {
            if (err) {
                console.error("XML Parse Error:", err);
                return res.status(500).json({ error: "Failed to parse XML from Tally" });
            }

            try {
                const collection = result?.ENVELOPE?.BODY?.DATA?.COLLECTION;

                if (!collection || !collection.COSTCATEGORY) {
                    return res.json({ groups: [] });
                }

                const groupsArray = Array.isArray(collection.COSTCATEGORY)
                    ? collection.COSTCATEGORY
                    : [collection.COSTCATEGORY];

                const groupList = groupsArray.map((g) => ({
                    name: g?.$.NAME || ""
                }));

                res.json({ groups: groupList });
            } catch (parseError) {
                console.error("Parse Structure Error:", parseError);
                res.status(500).json({ error: "Invalid Employee Groups format." });
            }
        });
    } catch (error) {
        console.error("Tally Connection Error:", error);
        res.status(500).json({ error: "Failed to fetch Employee Groups from Tally." });
    }
};

const deleteEmployeeCategory = async (req, res) => {
    const { name } = req.body;

    if (!name) {
        return res.status(400).json({ error: "Employee Category name is required" });
    }

    const xml = `
  <ENVELOPE>
    <HEADER>
      <TALLYREQUEST>Import Data</TALLYREQUEST>
    </HEADER>
    <BODY>
      <IMPORTDATA>
        <REQUESTDESC>
          <REPORTNAME>All Masters</REPORTNAME>
        </REQUESTDESC>
        <REQUESTDATA>
          <TALLYMESSAGE xmlns:UDF="TallyUDF">
            <COSTCATEGORY NAME="${name}" ACTION="DELETE">
              <NAME>${name}</NAME>
            </COSTCATEGORY>
          </TALLYMESSAGE>
        </REQUESTDATA>
      </IMPORTDATA>
    </BODY>
  </ENVELOPE>`;

    try {
        const response = await axios.post(TALLY_URL, xml, {
            headers: { "Content-Type": "application/xml" },
        });

        xml2js.parseString(response.data, { explicitArray: false }, (err, result) => {
            if (err) {
                console.error("Parse Error:", err);
                return res.status(500).json({ error: "Failed to parse Tally XML response" });
            }

            const tallyResponse = result?.RESPONSE;
            const deleted = tallyResponse?.DELETED || "0";
            const errorCount = tallyResponse?.ERRORS || "1";

            if (errorCount !== "0") {
                return res.status(400).json({ status: "error", message: "Failed to delete Employee Category" });
            }

            const message =
                deleted === "1"
                    ? "Employee Category deleted successfully!"
                    : "No Employee Category found to delete.";

            res.json({ status: "success", message });
        });
    } catch (error) {
        console.error("Delete Employee Category Error:", error);
        res.status(500).json({ error: "Failed to delete Employee Category in Tally" });
    }
};

const createEmployeeCategory = async (req, res) => {
    const { name, parent } = req.body;

    if (!name) {
        return res.status(400).json({ error: "Employee Category name is required" });
    }

    const xml = `
  <ENVELOPE>
    <HEADER>
      <TALLYREQUEST>Import Data</TALLYREQUEST>
    </HEADER>
    <BODY>
      <IMPORTDATA>
        <REQUESTDESC>
          <REPORTNAME>All Masters</REPORTNAME>
        </REQUESTDESC>
        <REQUESTDATA>
          <TALLYMESSAGE xmlns:UDF="TallyUDF">
            <COSTCATEGORY NAME="${name}" ACTION="Create">
              <NAME>${name}</NAME>
              ${parent ? `<PARENT>${parent}</PARENT>` : ""}
            </COSTCATEGORY>
          </TALLYMESSAGE>
        </REQUESTDATA>
      </IMPORTDATA>
    </BODY>
  </ENVELOPE>`;

    try {
        const response = await axios.post(TALLY_URL, xml, {
            headers: { "Content-Type": "application/xml" }
        });

        xml2js.parseString(response.data, { explicitArray: false }, (err, result) => {
            if (err) {
                console.error("Parse Error:", err);
                return res.status(500).json({ error: "Failed to parse Tally response" });
            }

            const tallyResponse = result?.RESPONSE;
            const created = tallyResponse?.CREATED || "0";
            const altered = tallyResponse?.ALTERED || "0";
            const errorCount = tallyResponse?.ERRORS || "1";

            if (errorCount !== "0") {
                return res.status(400).json({ status: "error", message: "Failed to create Employee Category" });
            }

            const message =
                created === "1"
                    ? "Employee Category created successfully!"
                    : altered === "1"
                        ? "Employee Category updated successfully!"
                        : "No changes made in Tally.";

            res.json({ status: "success", message });
        });
    } catch (err) {
        console.error("Tally Create Error:", err);
        res.status(500).json({ error: "Failed to connect or create Employee Category in Tally" });
    }
};

const getEmployeeCategory = async (req, res) => {
    const xml = `
  <ENVELOPE>
    <HEADER>
      <VERSION>1</VERSION>
      <TALLYREQUEST>EXPORT</TALLYREQUEST>
      <TYPE>COLLECTION</TYPE>
      <ID>List of EmployeeCategories</ID>
    </HEADER>
    <BODY>
      <DESC>
        <STATICVARIABLES>
          <SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT>
        </STATICVARIABLES>
        <TDL>
          <TDLMESSAGE>
            <COLLECTION NAME="List of EmployeeCategories">
              <TYPE>EmployeeCategory</TYPE>
              <NATIVEMETHOD>NAME</NATIVEMETHOD>
              <NATIVEMETHOD>PARENT</NATIVEMETHOD>
              <NATIVEMETHOD>ISDEFAULTOBJECT</NATIVEMETHOD>
              <NATIVEMETHOD>GUID</NATIVEMETHOD>
            </COLLECTION>
          </TDLMESSAGE>
        </TDL>
      </DESC>
    </BODY>
  </ENVELOPE>`;

    try {
        const response = await axios.post(TALLY_URL, xml, {
            headers: { 'Content-Type': 'application/xml' }
        });

        const xmlResponse = response.data;

        xml2js.parseString(xmlResponse, { explicitArray: false }, (err, result) => {
            if (err) {
                console.error("XML Parse Error:", err);
                return res.status(500).json({ error: "Failed to parse XML response" });
            }

            const coll = result?.ENVELOPE?.BODY?.DATA?.COLLECTION;
            const categories = coll?.COSTCATEGORY;

            if (!categories) return res.json({ employeeCategories: [] });

            const catArray = Array.isArray(categories) ? categories : [categories];

            const list = catArray.map(c => ({
                name: c?.$.NAME || "",
                parent: c?.PARENT || "",
                isDefault: c?.ISDEFAULTOBJECT || "",
                guid: c?.GUID || ""
            }));

            res.json({ employeeCategories: list });
        });
    } catch (err) {
        console.error("Tally employee-categories Fetch Error:", err);
        res.status(500).json({ error: "Failed to fetch employee categories from Tally" });
    }
};

const deleteGodown = async (req, res) => {
    const { name } = req.body;

    if (!name) {
        return res.status(400).json({ error: 'Godown name is required' });
    }

    // 🧾 XML Request to delete Godown
    const xml = `
  <ENVELOPE>
    <HEADER>
      <TALLYREQUEST>Import Data</TALLYREQUEST>
    </HEADER>
    <BODY>
      <IMPORTDATA>
        <REQUESTDESC>
          <REPORTNAME>All Masters</REPORTNAME>
        </REQUESTDESC>
        <REQUESTDATA>
          <TALLYMESSAGE>
            <GODOWN NAME="${name}" ACTION="Delete">
              <NAME>${name}</NAME>
            </GODOWN>
          </TALLYMESSAGE>
        </REQUESTDATA>
      </IMPORTDATA>
    </BODY>
  </ENVELOPE>`;

    try {
        const response = await axios.post(TALLY_URL, xml, {
            headers: { 'Content-Type': 'application/xml' },
        });

        const xmlResponse = response.data;

        // Optional: Parse tally response
        if (xmlResponse.includes('<DELETED>1</DELETED>')) {
            res.json({ success: true, message: `Godown "${name}" deleted successfully!` });
        } else if (xmlResponse.includes('<ERRORS>1</ERRORS>')) {
            res.status(400).json({ error: 'Failed to delete godown in Tally' });
        } else {
            res.json({ message: 'No changes made in Tally', rawResponse: xmlResponse });
        }
    } catch (error) {
        console.error('Tally Delete Error:', error);
        res.status(500).json({ error: 'Failed to delete godown from Tally' });
    }
};

const createGodown = async (req, res) => {
    const { godownName, parentName } = req.body;

    if (!godownName) {
        return res.status(400).json({ error: "Godown name is required." });
    }

    // 🧾 XML to send to Tally
    const xml = `
  <ENVELOPE>
    <HEADER>
      <TALLYREQUEST>Import Data</TALLYREQUEST>
    </HEADER>
    <BODY>
      <IMPORTDATA>
        <REQUESTDESC>
          <REPORTNAME>All Masters</REPORTNAME>
        </REQUESTDESC>
        <REQUESTDATA>
          <TALLYMESSAGE>
            <GODOWN NAME="${godownName}" ACTION="Create">
              <NAME>${godownName}</NAME>
              ${parentName ? `<PARENT>${parentName}</PARENT>` : ""}
              <ISBATCHWISEON>No</ISBATCHWISEON>
              <ISCOSTCENTREON>No</ISCOSTCENTREON>
            </GODOWN>
          </TALLYMESSAGE>
        </REQUESTDATA>
      </IMPORTDATA>
    </BODY>
  </ENVELOPE>
  `;

    try {
        const response = await axios.post(TALLY_URL, xml, {
            headers: { "Content-Type": "application/xml" },
        });

        const data = response.data;

        // 🧠 Handle Tally Response
        if (data.includes("<CREATED>1</CREATED>")) {
            return res.json({ success: true, message: "Godown created successfully!" });
        } else if (data.includes("<ALTERED>1</ALTERED>")) {
            return res.json({ success: true, message: "Godown already exists and was updated." });
        } else if (data.includes("<ERRORS>1</ERRORS>")) {
            return res.status(400).json({ success: false, message: "Error in creating Godown. Please check Tally logs." });
        }

        res.json({ success: true, message: "Request sent to Tally.", raw: data });
    } catch (error) {
        console.error("Tally Error:", error.message);
        res.status(500).json({ success: false, message: "Failed to connect to Tally." });
    }
};

const getGodown = async (req, res) => {
    const xml = `
  <ENVELOPE>
    <HEADER>
      <VERSION>1</VERSION>
      <TALLYREQUEST>EXPORT</TALLYREQUEST>
      <TYPE>COLLECTION</TYPE>
      <ID>List of Godowns</ID>
    </HEADER>
    <BODY>
      <DESC>
        <STATICVARIABLES>
          <SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT>
        </STATICVARIABLES>
        <TDL>
          <TDLMESSAGE>
            <COLLECTION NAME="List of Godowns">
              <TYPE>Godown</TYPE>
              <FETCH>*</FETCH>
            </COLLECTION>
          </TDLMESSAGE>
        </TDL>
      </DESC>
    </BODY>
  </ENVELOPE>`;

    try {
        const response = await axios.post(TALLY_URL, xml, {
            headers: { "Content-Type": "application/xml" },
        });

        const xmlResponse = response.data;

        xml2js.parseString(xmlResponse, { explicitArray: false }, (err, result) => {
            if (err) {
                console.error("XML Parse Error:", err);
                return res.status(500).json({ error: "Failed to parse Tally XML response" });
            }


            try {
                const collection = result?.ENVELOPE?.BODY?.DATA?.COLLECTION;
                if (!collection || !collection.GODOWN) {
                    return res.json({ godowns: [] });
                }

                const godownArray = Array.isArray(collection.GODOWN)
                    ? collection.GODOWN
                    : [collection.GODOWN];

                const godowns = godownArray.map((g) => ({
                    name: g?.$?.NAME || "",
                    parent: g?.PARENT?._ || "",
                    isSubGodown: g?.ISSUBGODOWN?._ || "",
                    isBatchWise: g?.ISBATCHWISEON?._ || "",
                    isCostCentreOn: g?.ISCOSTCENTREON?._ || "",
                    guid: g?.GUID?._ || "",
                    alterId: g?.ALTERID?._ || "",
                    masterId: g?.MASTERID?._ || "",
                }));

                res.json({ godowns });
            } catch (parseError) {
                console.error("Parse Error:", parseError);
                res.status(500).json({ error: "Invalid godown format from Tally." });
            }
        });
    } catch (error) {
        console.error("Tally godowns Fetch Error:", error);
        console.error("Tally godowns Fetch Error Message:", error.message);
        res.status(500).json({ error: "Failed to fetch godowns from Tally." });
    }
};

const getStockCategories = async (req, res) => {
    const xml = `
  <ENVELOPE>
    <HEADER>
      <VERSION>1</VERSION>
      <TALLYREQUEST>EXPORT</TALLYREQUEST>
      <TYPE>COLLECTION</TYPE>
      <ID>List of StockCategories</ID>
    </HEADER>
    <BODY>
      <DESC>
        <STATICVARIABLES>
          <SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT>
        </STATICVARIABLES>
        <TDL>
          <TDLMESSAGE>
            <COLLECTION NAME="List of StockCategories" ISMODIFY="No">
              <TYPE>StockCategory</TYPE>
              <NATIVEMETHOD>NAME</NATIVEMETHOD>
              <NATIVEMETHOD>PARENT</NATIVEMETHOD>
              <NATIVEMETHOD>ISADDABLE</NATIVEMETHOD>
              <NATIVEMETHOD>ISSUBCATEGORY</NATIVEMETHOD>
              <NATIVEMETHOD>ISREVENUE</NATIVEMETHOD>
            </COLLECTION>
          </TDLMESSAGE>
        </TDL>
      </DESC>
    </BODY>
  </ENVELOPE>
  `;

    try {
        const response = await axios.post(TALLY_URL, xml, {
            headers: { "Content-Type": "application/xml" },
        });

        const xmlResponse = response.data;

        xml2js.parseString(xmlResponse, { explicitArray: false }, (err, result) => {
            if (err) {
                console.error("XML Parse Error:", err);
                return res.status(500).json({ error: "Failed to parse Tally XML response" });
            }

            try {
                const collection = result?.ENVELOPE?.BODY?.DATA?.COLLECTION;
                if (!collection || !collection.STOCKCATEGORY) {
                    return res.json({ stockCategories: [] });
                }

                const stockCategoryArray = Array.isArray(collection.STOCKCATEGORY)
                    ? collection.STOCKCATEGORY
                    : [collection.STOCKCATEGORY];

                const stockCategories = stockCategoryArray.map((cat) => ({
                    name: cat.$?.NAME || "",
                    parent: cat.PARENT?._ || "",
                    isAddable: cat.ISADDABLE?._ || "",
                    isSubCategory: cat.ISSUBCATEGORY?._ || "",
                    isRevenue: cat.ISREVENUE?._ || "",
                }));

                res.json({ stockCategories });
            } catch (parseError) {
                console.error("Parse Error:", parseError);
                res.status(500).json({ error: "Invalid stock category format from Tally." });
            }
        });
    } catch (error) {
        console.error("Tally stock-categories Fetch Error:", error.message);
        res.status(500).json({ error: "Failed to fetch stock categories from Tally." });
    }
};

const createStockGroup = async (req, res) => {
    const { name } = req.body;

    // 🧠 Build XML for Creating Stock Group in Tally
    const xml = `
  <ENVELOPE>
    <HEADER>
      <TALLYREQUEST>Import Data</TALLYREQUEST>
    </HEADER>
    <BODY>
      <IMPORTDATA>
        <REQUESTDESC>
          <REPORTNAME>All Masters</REPORTNAME>
          <STATICVARIABLES>
            <SVCURRENTCOMPANY>##YourCompanyName##</SVCURRENTCOMPANY>
          </STATICVARIABLES>
        </REQUESTDESC>
        <REQUESTDATA>
          <TALLYMESSAGE xmlns:UDF="TallyUDF">
            <STOCKGROUP ACTION="Create">
              <NAME>${name}</NAME>
            </STOCKGROUP>
          </TALLYMESSAGE>
        </REQUESTDATA>
      </IMPORTDATA>
    </BODY>
  </ENVELOPE>`;

    try {
        const response = await axios.post(TALLY_URL, xml, {
            headers: { "Content-Type": "application/xml" },
        });

        // Simple check — Tally usually sends <LINEERROR> or <CREATED>
        if (response.data.includes("<LINEERROR>")) {
            const match = response.data.match(/<LINEERROR>(.*?)<\/LINEERROR>/);
            return res.status(400).json({ success: false, message: match ? match[1] : "Tally Error" });
        }

        if (response.data.includes("<CREATED>1</CREATED>")) {
            return res.json({ success: true, message: "Stock Group created successfully" });
        }

        res.status(200).json({ success: true, message: "Request sent to Tally", response: response.data });
    } catch (error) {
        console.error("Tally Create Error:", error.message);
        res.status(500).json({ success: false, message: "Failed to create stock group", error: error.message });
    }
};

const getStockGroups = async (req, res) => {
    const xml = `
    <ENVELOPE>
      <HEADER>
        <VERSION>1</VERSION>
        <TALLYREQUEST>EXPORT</TALLYREQUEST>
        <TYPE>COLLECTION</TYPE>
        <ID>List of StockGroups</ID>
      </HEADER>
      <BODY>
        <DESC>
          <STATICVARIABLES>
            <SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT>
          </STATICVARIABLES>
          <TDL>
            <TDLMESSAGE>
              <COLLECTION NAME="List of StockGroups" ISMODIFY="No">
                <TYPE>StockGroup</TYPE>
                <NATIVEMETHOD>NAME</NATIVEMETHOD>
                <NATIVEMETHOD>PARENT</NATIVEMETHOD>
                <NATIVEMETHOD>ISADDABLE</NATIVEMETHOD>
                <NATIVEMETHOD>ISSUBGROUP</NATIVEMETHOD>
                <NATIVEMETHOD>ISBILLWISEON</NATIVEMETHOD>
                <NATIVEMETHOD>ISREVENUE</NATIVEMETHOD>
                <NATIVEMETHOD>ISGSTAPPLICABLE</NATIVEMETHOD>
                <NATIVEMETHOD>ISCOSTCENTREON</NATIVEMETHOD>
              </COLLECTION>
            </TDLMESSAGE>
          </TDL>
        </DESC>
      </BODY>
    </ENVELOPE>
  `;

    try {
        const response = await axios.post(TALLY_URL, xml, {
            headers: { "Content-Type": "application/xml" },
        });

        const xmlResponse = response.data;

        xml2js.parseString(xmlResponse, { explicitArray: false }, (err, result) => {
            if (err) {
                console.error("XML Parse Error:", err);
                return res.status(500).json({ error: "Failed to parse Tally XML response" });
            }

            try {
                const collection = result?.ENVELOPE?.BODY?.DATA?.COLLECTION;
                if (!collection || !collection.STOCKGROUP) {
                    return res.json({ stockGroups: [] });
                }

                const stockGroupArray = Array.isArray(collection.STOCKGROUP)
                    ? collection.STOCKGROUP
                    : [collection.STOCKGROUP];

                const stockGroups = stockGroupArray.map((g) => ({
                    name: g.$?.NAME || "",
                    parent: g.PARENT?._ || "",
                    isAddable: g.ISADDABLE?._ || "",
                    isSubGroup: g.ISSUBGROUP?._ || "",
                    isBillWiseOn: g.ISBILLWISEON?._ || "",
                    isRevenue: g.ISREVENUE?._ || "",
                    isGSTApplicable: g.ISGSTAPPLICABLE?._ || "",
                    isCostCentreOn: g.ISCOSTCENTREON?._ || "",
                }));

                res.json({ stockGroups });
            } catch (parseError) {
                console.error(parseError);
                res.status(500).json({ error: "Invalid stock group format from Tally." });
            }
        });
    } catch (error) {
        console.error("Tally stock-groups Fetch Error:", error.message);
        res.status(500).json({ error: "Failed to fetch stock groups from Tally." });
    }
};

const getScenarios = async (req, res) => {
    const xml = `
    <ENVELOPE>
      <HEADER>
        <VERSION>1</VERSION>
        <TALLYREQUEST>EXPORT</TALLYREQUEST>
        <TYPE>COLLECTION</TYPE>
        <ID>List of Scenario</ID>
      </HEADER>
      <BODY>
        <DESC>
          <STATICVARIABLES>
            <SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT>
          </STATICVARIABLES>
          <TDL>
            <TDLMESSAGE>
              <COLLECTION NAME="List of Scenario" ISMODIFY="No">
                <TYPE>SCENARIO</TYPE>
                <NATIVEMETHOD>NAME</NATIVEMETHOD>
                <NATIVEMETHOD>PARENT</NATIVEMETHOD>
                <NATIVEMETHOD>USEFOREXPORT</NATIVEMETHOD>
                <NATIVEMETHOD>IGNORECLOSINGBALANCES</NATIVEMETHOD>
              </COLLECTION>
            </TDLMESSAGE>
          </TDL>
        </DESC>
      </BODY>
    </ENVELOPE>
  `;

    try {
        const response = await axios.post(TALLY_URL, xml, {
            headers: { "Content-Type": "application/xml" },
        });

        const xmlResponse = response.data;

        xml2js.parseString(xmlResponse, { explicitArray: false }, (err, result) => {
            if (err) {
                return res.status(500).json({ error: "Failed to parse Tally XML." });
            }

            try {
                const collection = result?.ENVELOPE?.BODY?.DATA?.COLLECTION;
                if (!collection || !collection.SCENARIO) {
                    return res.json({ scenarios: [] });
                }

                const scenarioArray = Array.isArray(collection.SCENARIO)
                    ? collection.SCENARIO
                    : [collection.SCENARIO];

                const scenarios = scenarioArray.map((s) => ({
                    name: s.$?.NAME || "",
                    parent: s.PARENT || "",
                    useForExport: s.USEFOREXPORT || "",
                    ignoreClosingBalances: s.IGNORECLOSINGBALANCES || "",
                }));

                res.json({ scenarios });
            } catch (parseError) {
                console.error(parseError);
                res.status(500).json({ error: "Invalid Scenarios format." });
            }
        });
    } catch (error) {
        console.error("Tally request failed:", error.message);
        res.status(500).json({ error: "Failed to fetch scenarios from Tally." });
    }
};

const getBudgets = async (req, res) => {
    const xml = `
    <ENVELOPE>
      <HEADER>
        <VERSION>1</VERSION>
        <TALLYREQUEST>EXPORT</TALLYREQUEST>
        <TYPE>COLLECTION</TYPE>
        <ID>List of Budgets</ID>
      </HEADER>
      <BODY>
        <DESC>
          <STATICVARIABLES>
            <SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT>
          </STATICVARIABLES>
          <TDL>
            <TDLMESSAGE>
              <COLLECTION NAME="List of Budgets" ISMODIFY="No">
                <TYPE>BUDGET</TYPE>
                <NATIVEMETHOD>NAME</NATIVEMETHOD>
                <NATIVEMETHOD>PARENT</NATIVEMETHOD>
                <NATIVEMETHOD>STARTDATE</NATIVEMETHOD>
                <NATIVEMETHOD>ENDDATE</NATIVEMETHOD>
              </COLLECTION>
            </TDLMESSAGE>
          </TDL>
        </DESC>
      </BODY>
    </ENVELOPE>
  `;

    try {
        const response = await axios.post(TALLY_URL, xml, {
            headers: { "Content-Type": "application/xml" },
        });

        const xmlResponse = response.data;

        // Parse XML to JSON
        xml2js.parseString(xmlResponse, { explicitArray: false }, (err, result) => {
            if (err) {
                return res.status(500).json({ error: "Failed to parse Tally XML." });
            }

            try {
                const collection = result?.ENVELOPE?.BODY?.DATA?.COLLECTION;
                if (!collection || !collection.BUDGET) {
                    return res.json({ budgets: [] });
                }

                const budgetArray = Array.isArray(collection.BUDGET)
                    ? collection.BUDGET
                    : [collection.BUDGET];

                const budgets = budgetArray.map((b) => ({
                    name: b.$?.NAME || "",
                    parent: b.PARENT?._ || "",
                    startDate: b.STARTDATE?._ || "",
                    endDate: b.ENDDATE?._ || "",
                }));

                res.json({ budgets });
            } catch (parseError) {
                console.error(parseError);
                res.status(500).json({ error: "Invalid Budgets format." });
            }
        });
    } catch (error) {
        console.error("Tally request failed:", error.message);
        res.status(500).json({ error: "Failed to fetch budgets from Tally." });
    }
};

const getTestTally = async (req, res) => {
    try {
        const xml = `
      <ENVELOPE>
        <HEADER><TALLYREQUEST>EXPORT</TALLYREQUEST></HEADER>
        <BODY><DESC><STATICVARIABLES><SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT></STATICVARIABLES></DESC></BODY>
      </ENVELOPE>
    `;

        const response = await axios.post(TALLY_URL, xml, {
            headers: { "Content-Type": "application/xml" },
            timeout: 3000, // 3 sec timeout
        });

        if (response.status === 200) {
            res.json({ status: "connected" });
        } else {
            res.json({ status: "disconnected" });
        }
    } catch (err) {
        console.error("Tally connection failed:", err.message);
        res.json({ status: "disconnected" });
    }
};

const deleteGroup = async (req, res) => {
    const { name } = req.body;

    if (!name) {
        return res.status(400).json({ error: "Group name is required" });
    }

    // Correct Tally XML for deleting a Unit
    const xml = `
        <ENVELOPE>
            <HEADER>
                <TALLYREQUEST>Import Data</TALLYREQUEST>
            </HEADER>
            <BODY>
                <IMPORTDATA>
                    <REQUESTDESC>
                        <REPORTNAME>All Masters</REPORTNAME>
                    </REQUESTDESC>
                    <REQUESTDATA>
                        <TALLYMESSAGE>
                            <GROUP NAME="${name}" ACTION="Delete">
                                <NAME.LIST>
                                    <NAME>${name}</NAME>
                                </NAME.LIST>
                            </GROUP>
                        </TALLYMESSAGE>
                    </REQUESTDATA>
                </IMPORTDATA>
            </BODY>
        </ENVELOPE>`;

    try {
        const response = await axios.post(TALLY_URL, xml, {
            headers: { "Content-Type": "application/xml" },
        });

        // Parse response from Tally
        xml2js.parseString(response.data, { explicitArray: false }, (err, result) => {
            if (err) {
                console.error("Parse error:", err);
                return res.status(500).json({ error: "Failed to parse Tally response" });
            }
            const lineError = result?.RESPONSE?.LINEERROR;
            const status = lineError ? "error" : "success";
            const message = lineError || `Group '${name}' deleted successfully.`;

            res.json({ status, message });
        });
    } catch (error) {
        console.error("Delete Group failed:", error);
        res.status(500).json({ error: "Failed to delete Group" });
    }
};

const deleteUnit = async (req, res) => {
    const { name } = req.body;

    if (!name) {
        return res.status(400).json({ error: "Unit name is required" });
    }

    // Correct Tally XML for deleting a Unit
    const xml = `
        <ENVELOPE>
            <HEADER>
                <TALLYREQUEST>Import Data</TALLYREQUEST>
            </HEADER>
            <BODY>
                <IMPORTDATA>
                    <REQUESTDESC>
                        <REPORTNAME>All Masters</REPORTNAME>
                    </REQUESTDESC>
                    <REQUESTDATA>
                        <TALLYMESSAGE>
                            <UNIT NAME="${name}" ACTION="Delete">
                                <NAME.LIST>
                                    <NAME>${name}</NAME>
                                </NAME.LIST>
                            </UNIT>
                        </TALLYMESSAGE>
                    </REQUESTDATA>
                </IMPORTDATA>
            </BODY>
        </ENVELOPE>`;

    try {
        const response = await axios.post(TALLY_URL, xml, {
            headers: { "Content-Type": "application/xml" },
        });

        // Parse response from Tally
        xml2js.parseString(response.data, { explicitArray: false }, (err, result) => {
            if (err) {
                console.error("Parse error:", err);
                return res.status(500).json({ error: "Failed to parse Tally response" });
            }
            const lineError = result?.RESPONSE?.LINEERROR;
            const status = lineError ? "error" : "success";
            const message = lineError || `Unit '${name}' deleted successfully.`;

            res.json({ status, message });
        });
    } catch (error) {
        console.error("Delete Unit failed:", error);
        res.status(500).json({ error: "Failed to delete Unit" });
    }
};

const deleteLedger = async (req, res) => {
    const { name } = req.body;

    if (!name) {
        return res.status(400).json({ error: "Ledger name is required" });
    }

    // Correct Tally XML for deleting a Ledger
    const xml = `
        <ENVELOPE>
            <HEADER>
                <TALLYREQUEST>Import Data</TALLYREQUEST>
            </HEADER>
            <BODY>
                <IMPORTDATA>
                    <REQUESTDESC>
                        <REPORTNAME>All Masters</REPORTNAME>
                    </REQUESTDESC>
                    <REQUESTDATA>
                        <TALLYMESSAGE>
                            <LEDGER NAME="${name}" ACTION="Delete">
                                <NAME.LIST>
                                    <NAME>${name}</NAME>
                                </NAME.LIST>
                            </LEDGER>
                        </TALLYMESSAGE>
                    </REQUESTDATA>
                </IMPORTDATA>
            </BODY>
        </ENVELOPE>`;

    try {
        const response = await axios.post(TALLY_URL, xml, {
            headers: { "Content-Type": "application/xml" },
        });

        // Parse response from Tally
        xml2js.parseString(response.data, { explicitArray: false }, (err, result) => {
            if (err) {
                console.error("Parse error:", err);
                return res.status(500).json({ error: "Failed to parse Tally response" });
            }
            const lineError = result?.RESPONSE?.LINEERROR;
            const status = lineError ? "error" : "success";
            const message = lineError || `Ledger '${name}' deleted successfully.`;

            res.json({ status, message });
        });
    } catch (error) {
        console.error("Delete Ledger failed:", error);
        res.status(500).json({ error: "Failed to delete Ledger" });
    }
};

const deleteStockItem = async (req, res) => {
    const { name } = req.body;

    if (!name) {
        return res.status(400).json({ error: "Stock item name is required" });
    }

    // Correct Tally XML for deleting a Stock Item
    const xml = `
        <ENVELOPE>
            <HEADER>
                <TALLYREQUEST>Import Data</TALLYREQUEST>
            </HEADER>
            <BODY>
                <IMPORTDATA>
                    <REQUESTDESC>
                        <REPORTNAME>All Masters</REPORTNAME>
                    </REQUESTDESC>
                    <REQUESTDATA>
                        <TALLYMESSAGE>
                            <STOCKITEM NAME="${name}" ACTION="Delete">
                                <NAME.LIST>
                                    <NAME>${name}</NAME>
                                </NAME.LIST>
                            </STOCKITEM>
                        </TALLYMESSAGE>
                    </REQUESTDATA>
                </IMPORTDATA>
            </BODY>
        </ENVELOPE>`;

    try {
        const response = await axios.post(TALLY_URL, xml, {
            headers: { "Content-Type": "application/xml" },
        });

        // Parse response from Tally
        xml2js.parseString(response.data, { explicitArray: false }, (err, result) => {
            if (err) {
                console.error("Parse error:", err);
                return res.status(500).json({ error: "Failed to parse Tally response" });
            }
            const lineError = result?.RESPONSE?.LINEERROR;
            const status = lineError ? "error" : "success";
            const message = lineError || `Stock item '${name}' deleted successfully.`;

            res.json({ status, message });
        });
    } catch (error) {
        console.error("Delete stock item failed:", error);
        res.status(500).json({ error: "Failed to delete stock item" });
    }
};

const createStockItem = async (req, res) => {
    const { name, baseUnits, openingBalance, hsnCode, gstRate } = req.body;

    if (!name || !baseUnits) {
        return res.status(400).json({ error: "Name and Base Unit are required" });
    }

    // Build Tally XML
    const xml = `
      <ENVELOPE>
        <HEADER>
            <TALLYREQUEST>Import Data</TALLYREQUEST>
        </HEADER>
        <BODY>
            <IMPORTDATA>
                <REQUESTDESC>
                    <REPORTNAME>All Masters</REPORTNAME>
                </REQUESTDESC>
                <REQUESTDATA>
                    <TALLYMESSAGE xmlns:UDF="TallyUDF">
                        <STOCKITEM Action="Create">
                            <NAME>${name}</NAME>
                            <BASEUNITS>${baseUnits}</BASEUNITS>
                            <OPENINGBALANCE>${openingBalance || 0}</OPENINGBALANCE>
                            <GSTAPPLICABLE>Applicable</GSTAPPLICABLE>
                            <GSTDETAILS.LIST>
                                <APPLICABLEFROM>${new Date().toISOString().slice(0, 10).replace(/-/g, '')}</APPLICABLEFROM>
                                <CALCULATIONTYPE>On Value</CALCULATIONTYPE>
                                <HSNCODE>${hsnCode || ''}</HSNCODE>
                                <TAXABILITY>Taxable</TAXABILITY>
                                <STATEWISEDETAILS.LIST>
                                    <STATENAME>Any</STATENAME>
                                    <RATEDETAILS.LIST>
                                        <GSTRATEDUTYHEAD>Central Tax</GSTRATEDUTYHEAD>
                                        <GSTRATEVALUATIONTYPE>Based on Value</GSTRATEVALUATIONTYPE>
                                        <GSTRATE>${gstRate ? gstRate / 2 : 9}</GSTRATE>
                                    </RATEDETAILS.LIST>
                                    <RATEDETAILS.LIST>
                                        <GSTRATEDUTYHEAD>State Tax</GSTRATEDUTYHEAD>
                                        <GSTRATEVALUATIONTYPE>Based on Value</GSTRATEVALUATIONTYPE>
                                        <GSTRATE>${gstRate ? gstRate / 2 : 9}</GSTRATE>
                                    </RATEDETAILS.LIST>
                                    <RATEDETAILS.LIST>
                                        <GSTRATEDUTYHEAD>Integrated Tax</GSTRATEDUTYHEAD>
                                        <GSTRATEVALUATIONTYPE>Based on Value</GSTRATEVALUATIONTYPE>
                                        <GSTRATE>${gstRate || 18}</GSTRATE>
                                    </RATEDETAILS.LIST>
                                    <RATEDETAILS.LIST>
                                        <GSTRATEDUTYHEAD>Cess</GSTRATEDUTYHEAD>
                                        <GSTRATEVALUATIONTYPE>Based on Value</GSTRATEVALUATIONTYPE>
                                    </RATEDETAILS.LIST>
                                </STATEWISEDETAILS.LIST>
                            </GSTDETAILS.LIST>
                        </STOCKITEM>
                    </TALLYMESSAGE>
                </REQUESTDATA>
            </IMPORTDATA>
        </BODY>
      </ENVELOPE>`;

    try {
        const response = await axios.post(TALLY_URL, xml, {
            headers: { "Content-Type": "application/xml" }
        });

        res.json({ message: "Stock item created successfully", tallyResponse: response.data });
    } catch (err) {
        console.error("Tally Error:", err);
        res.status(500).json({ error: "Failed to create stock item" });
    }
};

const createUnit = async (req, res) => {
    const { name } = req.body;

    const xml = `
        <ENVELOPE>
        <HEADER>
            <TALLYREQUEST>Import Data</TALLYREQUEST>
        </HEADER>
        <BODY>
            <IMPORTDATA>
                <REQUESTDESC>
                    <REPORTNAME>All Masters</REPORTNAME>
                </REQUESTDESC>
                <REQUESTDATA>
                    <TALLYMESSAGE xmlns:UDF="TallyUDF">
                        <UNIT Action="Create">
                            <ISSIMPLEUNIT>true</ISSIMPLEUNIT>
                            <NAME>${name}</NAME>
                        </UNIT>
                    </TALLYMESSAGE>
                </REQUESTDATA>
            </IMPORTDATA>
        </BODY>
    </ENVELOPE>`;

    try {
        const response = await axios.post(TALLY_URL, xml, {
            headers: { "Content-Type": "application/xml" }
        });

        res.json({ message: "Unit created", tally: response.data });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Failed to create unit" });
    }
};

const updateLedger = async (req, res) => {
    const { oldName, newName } = req.body;

    const xml = `
      <ENVELOPE>
        <HEADER>
          <TALLYREQUEST>Import Data</TALLYREQUEST>
        </HEADER>
        <BODY>
          <IMPORTDATA>
            <REQUESTDESC>
              <REPORTNAME>All Masters</REPORTNAME>
            </REQUESTDESC>
            <REQUESTDATA>
              <TALLYMESSAGE>
                <LEDGER NAME="${oldName}" ACTION="Alter">
                  <NAME>${newName}</NAME>
                </LEDGER>
              </TALLYMESSAGE>
            </REQUESTDATA>
          </IMPORTDATA>
        </BODY>
      </ENVELOPE>`;

    try {
        const response = await axios.post(TALLY_URL, xml, {
            headers: { "Content-Type": "application/xml" },
        });
        res.json({ message: "Ledger updated successfully", tallyResponse: response.data });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Failed to update ledger in Tally" });
    }
};

const getLedgerGroups = async (req, res) => {
    const xml = `
  <ENVELOPE>
    <HEADER>
      <VERSION>1</VERSION>
      <TALLYREQUEST>EXPORT</TALLYREQUEST>
      <TYPE>COLLECTION</TYPE>
      <ID>List of LedgerGroups</ID>
    </HEADER>
    <BODY>
      <DESC>
        <STATICVARIABLES>
          <SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT>
        </STATICVARIABLES>
        <TDL>
          <TDLMESSAGE>
            <COLLECTION NAME="List of LedgerGroups">
              <TYPE>Group</TYPE>
              <NATIVEMETHOD>NAME</NATIVEMETHOD>
              <NATIVEMETHOD>PARENT</NATIVEMETHOD>
              <NATIVEMETHOD>ISBILLWISEON</NATIVEMETHOD>
              <NATIVEMETHOD>ISREVENUE</NATIVEMETHOD>
              <NATIVEMETHOD>ISDEEMEDPOSITIVE</NATIVEMETHOD>
            </COLLECTION>
          </TDLMESSAGE>
        </TDL>
      </DESC>
    </BODY>
  </ENVELOPE>`;

    try {
        const response = await axios.post(TALLY_URL, xml, {
            headers: { "Content-Type": "application/xml" },
        });

        xml2js.parseString(
            response.data,
            { explicitArray: false, ignoreAttrs: false },
            (err, result) => {
                if (err) {
                    console.error("XML Parse Error:", err);
                    return res.status(500).json({ error: "Failed to parse Tally response" });
                }

                const coll = result?.ENVELOPE?.BODY?.DATA?.COLLECTION;
                const groups = coll?.GROUP;

                if (!groups) return res.json({ groups: [] });

                const gArr = Array.isArray(groups) ? groups : [groups];

                const list = gArr.map((g) => ({
                    name: g?.$?.NAME || "",
                    parent: g?.PARENT?._ || "",
                    isBillWise: g?.ISBILLWISEON?._ || "",
                    isRevenue: g?.ISREVENUE?._ || "",
                    isDeemedPositive: g?.ISDEEMEDPOSITIVE?._ || "",
                }));

                res.json({ groups: list });
            }
        );
    } catch (err) {
        console.error("Tally ledger-groups Fetch Error:", err);
        res.status(500).json({ error: "Failed to fetch ledger groups" });
    }
};

const createLedger = async (req, res) => {
    const { ledgerName, parent } = req.body;

    const xml = `
    <ENVELOPE>
      <HEADER><TALLYREQUEST>Import Data</TALLYREQUEST></HEADER>
      <BODY>
        <IMPORTDATA>
          <REQUESTDESC><REPORTNAME>All Masters</REPORTNAME></REQUESTDESC>
          <REQUESTDATA>
            <TALLYMESSAGE>
              <LEDGER NAME="${ledgerName}" ACTION="Create">
                <NAME>${ledgerName}</NAME>
                <PARENT>${parent}</PARENT>
              </LEDGER>
            </TALLYMESSAGE>
          </REQUESTDATA>
        </IMPORTDATA>
      </BODY>
    </ENVELOPE>`;

    try {
        const response = await axios.post(TALLY_URL, xml, {
            headers: { "Content-Type": "application/xml" }
        });
        res.json({ message: "Ledger created", tally: response.data });
    } catch (err) {
        res.status(500).json({ error: "Failed to create ledger" });
    }
};

const getVoucherTypes = async (req, res) => {
    const xml = `
  <ENVELOPE>
    <HEADER>
      <VERSION>1</VERSION>
      <TALLYREQUEST>EXPORT</TALLYREQUEST>
      <TYPE>COLLECTION</TYPE>
      <ID>Custom List of VoucherTypes</ID>
    </HEADER>
    <BODY>
      <DESC>
        <STATICVARIABLES>
          <SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT>
        </STATICVARIABLES>
        <TDL>
          <TDLMESSAGE>
            <COLLECTION NAME="Custom List of VoucherTypes" ISINITIALIZE="Yes">
              <TYPE>VoucherType</TYPE>
              <NATIVEMETHOD>NAME</NATIVEMETHOD>
              <NATIVEMETHOD>VCHTYPE</NATIVEMETHOD>
              <NATIVEMETHOD>NUMBERINGMETHOD</NATIVEMETHOD>
              <NATIVEMETHOD>ISOPTIONAL</NATIVEMETHOD>
              <NATIVEMETHOD>ISINVOICE</NATIVEMETHOD>
              <NATIVEMETHOD>ISDEEMEDPOSITIVE</NATIVEMETHOD>
              <NATIVEMETHOD>PARENT</NATIVEMETHOD>
              <NATIVEMETHOD>VOUCHERTYPEDESC</NATIVEMETHOD>
              <NATIVEMETHOD>USEFORPOS</NATIVEMETHOD>
              <NATIVEMETHOD>ISADJUSTMENTVOUCHER</NATIVEMETHOD>
              <NATIVEMETHOD>ISDEPOSITVOUCHER</NATIVEMETHOD>
              <NATIVEMETHOD>ALTERID</NATIVEMETHOD>
              <NATIVEMETHOD>MASTERID</NATIVEMETHOD>
            </COLLECTION>
          </TDLMESSAGE>
        </TDL>
      </DESC>
    </BODY>
  </ENVELOPE>`;

    try {
        const response = await axios.post(TALLY_URL, xml, {
            headers: { "Content-Type": "application/xml" }
        });

        const xmlResponse = response.data;

        xml2js.parseString(xmlResponse, { explicitArray: false, ignoreAttrs: false }, (err, result) => {
            if (err) {
                console.error("XML Parse Error:", err);
                return res.status(500).json({ error: "Failed to parse Tally XML response" });
            }

            const collection = result?.ENVELOPE?.BODY?.DATA?.COLLECTION;
            const vouchers = collection?.VOUCHERTYPE;
            if (!vouchers) return res.json({ voucherTypes: [] });

            const vArr = Array.isArray(vouchers) ? vouchers : [vouchers];

            const list = vArr.map(v => ({
                name: v?.$?.NAME || "",
                typeName: v?.VCHTYPE?._ || v?.VCHTYPE || "",
                numberingMethod: v?.NUMBERINGMETHOD?._ || v?.NUMBERINGMETHOD || "",
                isOptional: v?.ISOPTIONAL?._ || v?.ISOPTIONAL || "",
                isInvoice: v?.ISINVOICE?._ || v?.ISINVOICE || "",
                isDeemedPositive: v?.ISDEEMEDPOSITIVE?._ || v?.ISDEEMEDPOSITIVE || "",
                parent: v?.PARENT?._ || v?.PARENT || "",
                description: v?.VOUCHERTYPEDESC?._ || v?.VOUCHERTYPEDESC || "",
                useForPOS: v?.USEFORPOS?._ || v?.USEFORPOS || "",
                isAdjustment: v?.ISADJUSTMENTVOUCHER?._ || v?.ISADJUSTMENTVOUCHER || "",
                isDeposit: v?.ISDEPOSITVOUCHER?._ || v?.ISDEPOSITVOUCHER || "",
                alterId: v?.ALTERID?._ || v?.ALTERID || "",
                masterId: v?.MASTERID?._ || v?.MASTERID || ""
            }));

            res.json({ voucherTypes: list });
        });
    } catch (err) {
        console.error("Tally voucher-types Fetch Error:", err);
        res.status(500).json({ error: "Failed to fetch voucher types from Tally" });
    }
};

const getUnits = async (req, res) => {
    const xml = `
    <ENVELOPE>
        <HEADER>
            <VERSION>1</VERSION>
            <TALLYREQUEST>EXPORT</TALLYREQUEST>
            <TYPE>COLLECTION</TYPE>
            <ID>List of Units</ID>
        </HEADER>
        <BODY>
            <DESC>
                <STATICVARIABLES>
                    <SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT>
                </STATICVARIABLES>
                <TDL>
                    <TDLMESSAGE>
                        <COLLECTION NAME="List of Units">
                            <TYPE>Unit</TYPE>
                            <FETCH>*</FETCH>
                        </COLLECTION>
                    </TDLMESSAGE>
                </TDL>
            </DESC>
        </BODY>
    </ENVELOPE>`;

    try {
        const response = await axios.post(TALLY_URL, xml, {
            headers: { "Content-Type": "application/xml" }
        });

        const xmlResponse = response.data;

        xml2js.parseString(xmlResponse, { explicitArray: false }, (err, result) => {

            if (err) return res.status(500).json({ error: "Failed to parse XML" });

            const units = result?.ENVELOPE?.BODY?.DATA?.COLLECTION?.UNIT;

            if (!units) return res.json({ units: [] });

            const unitArr = Array.isArray(units) ? units : [units];

            const unitList = unitArr.map(u => u.$.NAME);

            res.json({ units: unitList });
        });

    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Failed to fetch units" });
    }
};

const getCurrenices = async (req, res) => {
    const xml = `
<ENVELOPE>
    <HEADER>
        <VERSION>1</VERSION>
        <TALLYREQUEST>Export</TALLYREQUEST>
        <TYPE>Collection</TYPE>
        <ID>Currency</ID>
    </HEADER>
    <BODY>
        <DESC>
            <TDL>
                <TDLMESSAGE>
                    <COLLECTION NAME="Currency">
                        <TYPE>Currency</TYPE>
                        <NATIVEMETHOD>Name</NATIVEMETHOD>
                        <NATIVEMETHOD>Symbol</NATIVEMETHOD>
                    </COLLECTION>
                </TDLMESSAGE>
            </TDL>
        </DESC>
    </BODY>
</ENVELOPE>`;

    try {
        const response = await axios.post(TALLY_URL, xml, {
            headers: { "Content-Type": "application/xml" }
        });

        const xmlResponse = response.data;

        xml2js.parseString(xmlResponse, { explicitArray: false }, (err, result) => {
            if (err) return res.status(500).json({ error: "Failed to parse Tally XML." });

            try {
                const collection = result?.ENVELOPE?.BODY?.DATA?.COLLECTION;
                if (!collection || !collection.CURRENCY)
                    return res.json({ currency: [] });

                const currencyArray = Array.isArray(collection.CURRENCY)
                    ? collection.CURRENCY
                    : [collection.CURRENCY];

                const currencyList = currencyArray.map(c => ({
                    name: c.NAME?._ || c.NAME,         // Handles both formats
                    symbol: c.SYMBOL?._ || c.SYMBOL    // If symbol exists
                }));

                res.json({ currency: currencyList });

            } catch (e) {
                res.status(500).json({ error: "Invalid currency XML format." });
            }
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Failed to fetch currency list from Tally." });
    }
};

const getGroups = async (req, res) => {
    const xml = `
        <ENVELOPE>
    <HEADER>
        <VERSION>1</VERSION>
        <TALLYREQUEST>Export</TALLYREQUEST>
        <TYPE>Collection</TYPE>
        <ID>Groups</ID>
    </HEADER>
    <BODY>
        <DESC>
            <STATICVARIABLES>             
			</STATICVARIABLES>
            <TDL>
                <TDLMESSAGE>
                    <COLLECTION ISMODIFY="No" ISFIXED="No" ISINITIALIZE="No" ISOPTION="No" ISINTERNAL="No" NAME="Ledgers">
                        <TYPE>Group</TYPE>
                        <NATIVEMETHOD>Address</NATIVEMETHOD>
                        <NATIVEMETHOD>*</NATIVEMETHOD>
                        <FILTERS>Ledgerfilter</FILTERS>
                    </COLLECTION>
                    <SYSTEM TYPE="Formulae" NAME="Ledgerfilter">$Name="Abhilashloan a/c"</SYSTEM>
                </TDLMESSAGE>
            </TDL>
        </DESC>
    </BODY>
</ENVELOPE>`;

    try {
        const response = await axios.post(TALLY_URL, xml, {
            headers: { 'Content-Type': 'application/xml' }
        });

        const xmlResponse = response.data;

        // Parse XML
        xml2js.parseString(xmlResponse, { explicitArray: false }, (err, result) => {
            if (err) {
                return res.status(500).json({ error: 'Failed to parse Tally XML.' });
            }
            try {
                const collection = result?.ENVELOPE?.BODY?.DATA?.COLLECTION;
                if (!collection || !collection.GROUP) {
                    return res.json({ groups: [] });
                }
                const groupArray = Array.isArray(collection.GROUP)
                    ? collection.GROUP
                    : [collection.GROUP];
                const groupList = groupArray.map(l => l.$.NAME);
                res.json({ groups: groupList });
            } catch (parseError) {
                res.status(500).json({ error: 'Invalid groups list format.' });
            }
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to fetch groups from Tally.' });
    }
};


const createSale = async (req, res) => {
    const { supplier, date, voucherNo, narration, items, purchaseLedger, total } = req.body;

    if (!supplier || !date || !voucherNo || !items?.length) {
        return res.status(400).json({ error: "Missing required fields" });
    }

    // 🧠 Convert date to Tally format: YYYYMMDD
    const tallyDate = date.replaceAll("-", "");

    const inventoryXML = items
        .map(
            (it) => `
            <INVENTORYENTRIES.LIST>
                <STOCKITEMNAME>${it.itemName}</STOCKITEMNAME>
                <ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE>
                <ISLASTDEEMEDPOSITIVE>Yes</ISLASTDEEMEDPOSITIVE>
                <ISAUTONEGATE>No</ISAUTONEGATE>
                <ISSCRAP>No</ISSCRAP>
                <RATE>${it.rate?.toFixed(2)}/PCS</RATE>
                <AMOUNT>${it.amount.toFixed(2)}</AMOUNT>
                <ACTUALQTY>${it.quantity} PCS</ACTUALQTY>
                <BILLEDQTY>${it.quantity} PCS</BILLEDQTY>
                <BATCHALLOCATIONS.LIST>
                    <GODOWNNAME>Main Location</GODOWNNAME>
                    <DESTINATIONGODOWNNAME>Main Location</DESTINATIONGODOWNNAME>
                    <ORDERTYPE>Default</ORDERTYPE>
                    <ORDERNO>${voucherNo}</ORDERNO>
                    <DYNAMICCSTISCLEARED>No</DYNAMICCSTISCLEARED>
                    <AMOUNT>${it.amount.toFixed(2)}</AMOUNT>
                    <ACTUALQTY> ${it.quantity} PCS</ACTUALQTY>
                    <BILLEDQTY> ${it.quantity} PCS</BILLEDQTY>
                    <ORDERDUEDATE JD="45747" P="1-Apr-2025">1-Apr-2025</ORDERDUEDATE>
                </BATCHALLOCATIONS.LIST>
                <ACCOUNTINGALLOCATIONS.LIST>
                    <LEDGERNAME>${purchaseLedger}</LEDGERNAME>
                    <ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE>
                    <LEDGERFROMITEM>No</LEDGERFROMITEM>
                    <ISPARTYLEDGER>No</ISPARTYLEDGER>
                    <ISLASTDEEMEDPOSITIVE>Yes</ISLASTDEEMEDPOSITIVE>
                    <ISCAPVATNOTCLAIMED>No</ISCAPVATNOTCLAIMED>
                    <AMOUNT>${it.amount.toFixed(2)}</AMOUNT>
                </ACCOUNTINGALLOCATIONS.LIST>
            </INVENTORYENTRIES.LIST>
        `
        )
        .join("");

    // 🏗️ Build XML
    const xml = `
  <ENVELOPE>
    <HEADER>
        <TALLYREQUEST>Import Data</TALLYREQUEST>
    </HEADER>
    <BODY>
        <IMPORTDATA>
            <REQUESTDESC>
                <REPORTNAME>Vouchers</REPORTNAME>
                <STATICVARIABLES>
                    <SVCURRENTCOMPANY>Witty Company</SVCURRENTCOMPANY>
                </STATICVARIABLES>
            </REQUESTDESC>
            <REQUESTDATA>
                <TALLYMESSAGE>
                    <VOUCHER VCHTYPE="Sales Order" ACTION="Create" OBJVIEW="Invoice Voucher View">
                        <BASICBUYERADDRESS.LIST TYPE="String">
                            <BASICBUYERADDRESS>Ahmedabad</BASICBUYERADDRESS>
                        </BASICBUYERADDRESS.LIST>
                        <DATE>${tallyDate}</DATE>
                        <VATDEALERTYPE>Unregistered</VATDEALERTYPE>
                        <STATENAME>Gujarat</STATENAME>
                        <COUNTRYOFRESIDENCE>India</COUNTRYOFRESIDENCE>
                        <NATUREOFSALES>Not Applicable</NATUREOFSALES>
                        <PLACEOFSUPPLY>Gujarat</PLACEOFSUPPLY>
                        <PARTYNAME>${supplier}</PARTYNAME>
                        <PARTYLEDGERNAME>${supplier}</PARTYLEDGERNAME>
                        <VOUCHERTYPENAME>Sales Order</VOUCHERTYPENAME>
                        <REFERENCE>${voucherNo}</REFERENCE>
                        <VOUCHERNUMBER>7</VOUCHERNUMBER>
                        <BASICBASEPARTYNAME>${supplier}</BASICBASEPARTYNAME>
                        <PERSISTEDVIEW>Invoice Voucher View</PERSISTEDVIEW>
                        <BASICBUYERNAME>${supplier}</BASICBUYERNAME>
                        <CONSIGNEESTATENAME>Gujarat</CONSIGNEESTATENAME>
                        <DIFFACTUALQTY>No</DIFFACTUALQTY>
                        <ASORIGINAL>No</ASORIGINAL>
                        <FORJOBCOSTING>No</FORJOBCOSTING>
                        <ISOPTIONAL>No</ISOPTIONAL>
                        <EFFECTIVEDATE>20250401</EFFECTIVEDATE>
                        <USEFOREXCISE>No</USEFOREXCISE>
                        <USEFORINTEREST>No</USEFORINTEREST>
                        <USEFORGAINLOSS>No</USEFORGAINLOSS>
                        <USEFORGODOWNTRANSFER>No</USEFORGODOWNTRANSFER>
                        <USEFORCOMPOUND>No</USEFORCOMPOUND>
                        <USEFORSERVICETAX>No</USEFORSERVICETAX>
                        <ISDELETED>No</ISDELETED>
                        <ISONHOLD>No</ISONHOLD>
                        <EXCISETAXOVERRIDE>No</EXCISETAXOVERRIDE>
                        <IGNOREPOSVALIDATION>No</IGNOREPOSVALIDATION>
                        <ISTDSOVERRIDDEN>No</ISTDSOVERRIDDEN>
                        <ISTCSOVERRIDDEN>No</ISTCSOVERRIDDEN>
                        <ISVATOVERRIDDEN>No</ISVATOVERRIDDEN>
                        <ISSERVICETAXOVERRIDDEN>No</ISSERVICETAXOVERRIDDEN>
                        <ISEXCISEOVERRIDDEN>No</ISEXCISEOVERRIDDEN>
                        <ISGSTOVERRIDDEN>No</ISGSTOVERRIDDEN>
                        <IGNOREGSTINVALIDATION>No</IGNOREGSTINVALIDATION>
                        <ISCANCELLED>No</ISCANCELLED>
                        <HASCASHFLOW>No</HASCASHFLOW>
                        <ISPOSTDATED>No</ISPOSTDATED>
                        <USETRACKINGNUMBER>No</USETRACKINGNUMBER>
                        <ISINVOICE>No</ISINVOICE>
                        <MFGJOURNAL>No</MFGJOURNAL>
                        <HASDISCOUNTS>No</HASDISCOUNTS>
                        <ASPAYSLIP>No</ASPAYSLIP>
                        <ISCOSTCENTRE>No</ISCOSTCENTRE>
                        <ISSTXNONREALIZEDVCH>No</ISSTXNONREALIZEDVCH>
                        <ISBLANKCHEQUE>No</ISBLANKCHEQUE>
                        <ISVOID>No</ISVOID>
                        <ORDERLINESTATUS>No</ORDERLINESTATUS>
                        <ISVATDUTYPAID>Yes</ISVATDUTYPAID>
                        <CURRPARTYLEDGERNAME>${supplier}</CURRPARTYLEDGERNAME>
                        <CURRBASICBUYERNAME>Witty Company</CURRBASICBUYERNAME>
                        <CURRPARTYNAME>${supplier}</CURRPARTYNAME>
                        <CURRSTATENAME>Gujarat</CURRSTATENAME>
                        ${inventoryXML}
                        <LEDGERENTRIES.LIST>
                            <LEDGERNAME>${supplier}</LEDGERNAME>
                            <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
                            <LEDGERFROMITEM>No</LEDGERFROMITEM>
                            <ISPARTYLEDGER>No</ISPARTYLEDGER>
                            <ISLASTDEEMEDPOSITIVE>No</ISLASTDEEMEDPOSITIVE>
                            <ISCAPVATNOTCLAIMED>No</ISCAPVATNOTCLAIMED>
                            <AMOUNT>${total.toFixed(2)}</AMOUNT>
                            <BILLALLOCATIONS.LIST>
                                <NAME>7</NAME>
                                <BILLTYPE>New Ref</BILLTYPE>
                                <AMOUNT>${total.toFixed(2)}</AMOUNT>
                            </BILLALLOCATIONS.LIST>
                        </LEDGERENTRIES.LIST>
                    </VOUCHER>
                </TALLYMESSAGE>
            </REQUESTDATA>
        </IMPORTDATA>
    </BODY>
</ENVELOPE>
  `;
  

    try {

        console.log(xml)

        const response = await axios.post(TALLY_URL, xml, {
            headers: { "Content-Type": "application/xml" },
        });
        
        
        // parse Tally response
        xml2js.parseString(response.data, { explicitArray: false }, (err, result) => {
            if (err) return res.status(500).json({ error: "Invalid Tally response" });
            const status =
                result?.RESPONSE?.CREATED || "0";
            if (status === "1") {
                res.json({ success: true, message: "Sale created successfully in Tally" });
            } else {
                console.log("Tally response:", result);
                res.status(400).json({ error: "Failed to create Sale in Tally" });
            }
        });
    } catch (error) {
        console.error("Tally Sale Error:", error.message);
        res.status(500).json({ error: "Failed to send data to Tally" });
    }
};


module.exports = {
    getCompanies,
    getLedgers,
    getStockItems,
    getSalesHistory,
    getSalesSummary,
    getProfitLoss,
    getPurchaseHistory,
    createPurchase,
    getDayBook,
    getTrialBalance,
    createGroup,
    deleteEmloyee,
    getEmployees,
    getEmployeeGroups,
    deleteEmployeeCategory,
    createEmployeeCategory,
    getEmployeeCategory,
    deleteGodown,
    createGodown,
    getGodown,
    getStockCategories,
    createStockGroup,
    getStockGroups,
    getScenarios,
    getBudgets,
    getTestTally,
    deleteGroup,
    deleteUnit,
    deleteLedger,
    deleteStockItem,
    createStockItem,
    createUnit,
    updateLedger,
    getLedgerGroups,
    createLedger,
    getVoucherTypes,
    getUnits,
    getCurrenices,
    getGroups,
    createSale
};