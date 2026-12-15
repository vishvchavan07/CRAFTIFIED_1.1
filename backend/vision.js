'use strict';
// Request preparation only. No credentials, transport or automatic fallback to a paid service.
exports.enabled=false;
exports.prepareRequest=bytes=>({
  requests:[{image:{content:bytes.toString('base64')},features:[
    {type:'SAFE_SEARCH_DETECTION'},{type:'WEB_DETECTION',maxResults:5}
  ]}]
});
// Neither a web match nor a safety classification establishes authorship.
exports.reviewSignals=result=>({
  safety:result.safeSearchAnnotation||null,
  exactWebMatches:result.webDetection?.fullMatchingImages?.length||0,
  error:result.error?.message||null
});
