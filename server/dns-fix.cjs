
const dns = require("node:dns");

dns.setServers(["10.220.237.37"]);

require("./src/server.js");
