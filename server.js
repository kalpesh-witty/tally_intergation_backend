const express = require('express');
const axios = require('axios');
const bodyParser = require('body-parser');
const cors = require('cors');
const xml2js = require('xml2js');

const app = express();
app.use(cors());
app.use(bodyParser.json());

// Tally endpoint
const TALLY_URL = 'http://localhost:9000';
// const TALLY_URL = 'http://192.168.29.115:9000';

function generateTallyInvoiceXML(invoice) {
  return `
<ENVELOPE>
    <HEADER>
        <TALLYREQUEST>Import Data</TALLYREQUEST>
    </HEADER>
    <BODY>
        <IMPORTDATA>
            <REQUESTDESC>
                <REPORTNAME>Vouchers</REPORTNAME>
            </REQUESTDESC>
            <REQUESTDATA>
                <TALLYMESSAGE xmlns:UDF="TallyUDF">
                    <VOUCHER VCHTYPE="Sales" ACTION="Create">
                        <DATE>${invoice.date}</DATE>
                        <VOUCHERTYPENAME>Sales</VOUCHERTYPENAME>
                        <PARTYNAME>${invoice.customer}</PARTYNAME>
                        <BASICBASEPARTYNAME>${invoice.customer}</BASICBASEPARTYNAME>
                        <ALLLEDGERENTRIES.LIST>
                            <LEDGERNAME>${invoice.ledger}</LEDGERNAME>
                            <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
                            <AMOUNT>${invoice.amount}</AMOUNT>
                        </ALLLEDGERENTRIES.LIST>
                    </VOUCHER>
                </TALLYMESSAGE>
            </REQUESTDATA>
        </IMPORTDATA>
    </BODY>
</ENVELOPE>
    `;
}

app.post('/api/send-invoice', async (req, res) => {
  const invoice = req.body;

  try {
    const xmlData = generateTallyInvoiceXML(invoice);

    const response = await axios.post(TALLY_URL, xmlData, {
      headers: { 'Content-Type': 'application/xml' }
    });

    res.json({ success: true, tallyResponse: response.data });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/api/companies', async (req, res) => {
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
});

app.get("/api/ledgers", async (req, res) => {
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
    console.error("Tally Fetch Error:", error);
    res.status(500).json({ error: "Failed to fetch ledgers from Tally" });
  }
});

app.get('/api/stock-items', async (req, res) => {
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

    console.log(response.data)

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
});

app.get('/api/groups', async (req, res) => {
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
});

app.get('/api/currency', async (req, res) => {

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
});

app.get('/api/units', async (req, res) => {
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
                        <NATIVEMETHOD>NAME</NATIVEMETHOD>
                        <NATIVEMETHOD>ISSIMPLEUNIT</NATIVEMETHOD>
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
});

app.get('/api/voucher-types', async (req, res) => {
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
    console.error("Tally Fetch Error:", err);
    res.status(500).json({ error: "Failed to fetch voucher types from Tally" });
  }
});

app.post('/api/create-ledger', async (req, res) => {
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
});

app.get('/api/ledger-groups', async (req, res) => {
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
    console.error("Tally Fetch Error:", err);
    res.status(500).json({ error: "Failed to fetch ledger groups" });
  }
});

app.post("/api/update-ledger", async (req, res) => {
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
});

app.post('/api/create-unit', async (req, res) => {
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
});

app.post('/api/create-unit', async (req, res) => {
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
});

app.post('/api/create-stock-item', async (req, res) => {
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
});

app.post("/api/delete-stock-item", async (req, res) => {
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
});

app.post("/api/delete-ledger", async (req, res) => {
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
});

app.post("/api/delete-unit", async (req, res) => {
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
});

app.post("/api/delete-group", async (req, res) => {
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
});

app.get("/api/test-tally", async (req, res) => {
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
});

app.get("/api/budgets", async (req, res) => {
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
});

app.get("/api/scenarios", async (req, res) => {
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
});

app.get("/api/stock-groups", async (req, res) => {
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
    console.error("Tally Fetch Error:", error.message);
    res.status(500).json({ error: "Failed to fetch stock groups from Tally." });
  }
});

app.post("/api/create-stock-group", async (req, res) => {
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

    // Log raw Tally response
    console.log("Tally Response:", response.data);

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
});

app.get("/api/stock-categories", async (req, res) => {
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
    console.error("Tally Fetch Error:", error.message);
    res.status(500).json({ error: "Failed to fetch stock categories from Tally." });
  }
});

app.get("/api/godowns", async (req, res) => {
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
            <COLLECTION NAME="List of Godowns" ISMODIFY="No" ISFIXED="No">
              <TYPE>Godown</TYPE>
              <NATIVEMETHOD>NAME</NATIVEMETHOD>
              <NATIVEMETHOD>PARENT</NATIVEMETHOD>
              <NATIVEMETHOD>ISSUBGODOWN</NATIVEMETHOD>
              <NATIVEMETHOD>ISBATCHWISEON</NATIVEMETHOD>
              <NATIVEMETHOD>ISCOSTCENTREON</NATIVEMETHOD>
              <NATIVEMETHOD>GUID</NATIVEMETHOD>
              <NATIVEMETHOD>ALTERID</NATIVEMETHOD>
              <NATIVEMETHOD>MASTERID</NATIVEMETHOD>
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
    console.error("Tally Fetch Error:", error.message);
    res.status(500).json({ error: "Failed to fetch godowns from Tally." });
  }
});

app.post("/api/create-godown", async (req, res) => {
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
});

app.post('/api/delete-godown', async (req, res) => {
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
});

app.get('/api/employee-categories', async (req, res) => {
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
    console.error("Tally Fetch Error:", err);
    res.status(500).json({ error: "Failed to fetch employee categories from Tally" });
  }
});

app.post('/api/create-employee-category', async (req, res) => {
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
});

app.post("/api/delete-employee-category", async (req, res) => {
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
});

app.get("/api/employee-groups", async (req, res) => {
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
});

app.get("/api/employees", async (req, res) => {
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
});

app.post("/api/delete-employee", async (req, res) => {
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
});

app.post("/api/create-group", async (req, res) => {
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
});

app.get("/api/trial-balance", async (req, res) => {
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
});

app.get("/api/day-book", async (req, res) => {
  const { from, to } = req.query;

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

      const clean = (v) => (v && typeof v === "object" ? v._ || "" : v || "");

      const dayBook = array
        .map((v, index) => {
          const voucher = v?.VOUCHER || {};
          const clean = (val) =>
            val && typeof val === "object" ? val._ || "" : val || "";

          // 🛑 Skip entries without valid DATE
          if (!clean(voucher.DATE)) return null;

          // 🧮 Handle multiple ledger entries (array or single)
          let amount = 0;
          const ledgerEntries = voucher["LEDGERENTRIES.LIST"];
          if (ledgerEntries) {
            const entries = Array.isArray(ledgerEntries)
              ? ledgerEntries
              : [ledgerEntries];

            // Sum up all absolute amounts
            amount = entries.reduce((sum, entry) => {
              const val = parseFloat(clean(entry.AMOUNT)) || 0;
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


      res.json({ dayBook });
    });
  } catch (error) {
    console.error("Error fetching day book:", error.message);
    res.status(500).json({ error: "Failed to fetch day book from Tally." });
  }
});

app.post("/api/create-purchase", async (req, res) => {
  const { supplier, date, voucherNo, narration, items } = req.body;

  if (!supplier || !date || !voucherNo || !items?.length) {
    return res.status(400).json({ error: "Missing required fields" });
  }

  // 🧠 Convert date to Tally format: YYYYMMDD
  const tallyDate = date.replaceAll("-", "");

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
          <SVCURRENTCOMPANY>Witty Company
</SVCURRENTCOMPANY>
        </STATICVARIABLES>
      </REQUESTDESC>
      <TALLYMESSAGE>
        <VOUCHER VCHTYPE="Purchase Order" ACTION="Create">
          <DATE>20251113</DATE>
          <PARTYLEDGERNAME>Karan</PARTYLEDGERNAME>
          <ORDERNO>PO/001/2025</ORDERNO>
          <ALLINVENTORYENTRIES.LIST>
            <STOCKITEMNAME>Computer</STOCKITEMNAME>
            <AMOUNT>1000.00</AMOUNT>
            <RATE>100.00/PCS</RATE>
            <ACTUALQTY>10 PCS</ACTUALQTY>
            <BILLEDQTY>10 PCS</BILLEDQTY>
          </ALLINVENTORYENTRIES.LIST>
        </VOUCHER>
      </TALLYMESSAGE>
    </IMPORTDATA>
  </BODY>
</ENVELOPE>
  `;

  try {
    const response = await axios.post(TALLY_URL, xml, {
      headers: { "Content-Type": "application/xml" },
    });

    console.log(response)

    // parse Tally response
    xml2js.parseString(response.data, { explicitArray: false }, (err, result) => {
      if (err) return res.status(500).json({ error: "Invalid Tally response" });

      const status =
        result?.ENVELOPE?.BODY?.DATA?.IMPORTRESULT?.CREATED || "0";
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
});

app.get("/api/purchase-history", async (req, res) => {
  // Optional date filter via query
  const { fromDate, toDate } = req.query;

  // Convert to Tally date format (YYYYMMDD)
  const tallyFromDate = fromDate ? fromDate.replaceAll("-", "") : "";
  const tallyToDate = toDate ? toDate.replaceAll("-", "") : "";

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
          ${fromDate && toDate
      ? `<SVFROMDATE>${tallyFromDate}</SVFROMDATE>
                 <SVTODATE>${tallyToDate}</SVTODATE>`
      : ""
    }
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
});

app.get("/api/profit-loss", async (req, res) => {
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

    console.log(xmlResponse)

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
});

app.listen(5000, () => console.log('...Server running on port ::5000🚀'));
