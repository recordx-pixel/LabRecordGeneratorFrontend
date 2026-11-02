const dns = require("node:dns");

dns.setServers(["2001:4860:4860::6464"]);

require("./src/server.js");