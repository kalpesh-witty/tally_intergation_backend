const express = require('express');
const axios = require('axios');
const bodyParser = require('body-parser');
const cors = require('cors');
const xml2js = require('xml2js')
const routes = require("./routes");

const app = express();
app.use(cors());
app.use(bodyParser.json());

app.use("/api", routes);

app.listen(5000, () => console.log('Server running on port:5000🚀'));
