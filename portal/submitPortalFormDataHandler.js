const appConfig = require('../appConfig.js');
const { getErrorMessage } = require("../errorHandling/errorHandler.js");
const buildPortalAuthHeader = require('./authHandler.js');
const logger = require('../helper/logger');

async function submitForPortalAction(req, res) {
  const { tokenId } = req.body;

  try {
    if (!tokenId) {
      return res
        .status(400)
        .send({ error:"Missing tokenId or form" });
    }

    const rawHost = (req.get("X-Original-Server") || req.hostname);
    const portalConfig =
      appConfig[rawHost] ||
      Object.values(appConfig).find(cfg => {
        try {
          return new URL(cfg.apiHost).hostname === rawHost;
        } catch {
          return false;
        }
      }) ||
      {};

    const interfaceHost = portalConfig.apiHost;
    let submitPath = req.body?.path ||portalConfig.submitEndpoint;
    const interfaceMethod = req.body?.type || "POST";
    
    if (!interfaceHost || !submitPath) {
      logger.error(`Missing interface host/endpoints in appConfig`);
      return res
        .status(500)
        .send({ error: getErrorMessage("PORTAL_CONFIG_NOT_FOUND") || "Missing interface host/endpoints in appConfig" });
    }

    const submitUrl =  interfaceHost+submitPath;

    logger.debug(`SUBMIT URL ${submitUrl}`);

    const headers = {
      'Content-Type': 'application/json',
      ...buildPortalAuthHeader(portalConfig),
      ...(req.body?.headers || {}),
    };

    const savePayload = {
      token: tokenId
    };


    const submitResp = await fetch(submitUrl.toString(), {
      method: interfaceMethod,
      headers,
      body: JSON.stringify(savePayload) 
    });

    logger.debug(`SUBMIT RESPONSE  ${submitResp}`);

    if (!submitResp.ok) {
      const text = await submitResp.text();
      logger.error(`Submit failed: ${submitResp.status} ${text}`);
      return res
        .status(502)
        .send({ error: `Submit failed: ${submitResp.status} ${text}` });
    }

    return res.json({ status: 'success' });
  } catch (err) {
    logger.error(`submitNETPortal error: ${err}`);
    return res
      .status(500)
      .send({ error: getErrorMessage("ERROR_IN_EXECUTING_ACTION") || (err?.message || 'Unhandled error') });
  }
}

module.exports = submitForPortalAction;
