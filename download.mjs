const fits14 = /^v1\.4\/(?:EUV_synoptic\/(?:094|131|171|193|211|304|335)|EM\/(?:0\.6-1|1-2|2-4|4-8)MK|EM_total|Weighted_Temperature|Temperature_Width|Chi_squared)\/[0-9]{8}T(?:00|12)\.fits$/;
const png14 = /^v1\.4\/png\/(?:EUV_synoptic\/(?:094|131|171|193|211|304|335)|EM\/(?:0\.6-1|1-2|2-4|4-8)MK|EM_total|Weighted_Temperature|Temperature_Width|Chi_squared)\/[0-9]{8}T(?:00|12)\.png$/;
const keyPattern = /^v1\.2\/(?:(?:(?:EUV_synoptic|AIA_synoptic)\/(?:094|131|171|193|211|304|335)|Weighted_Temperature|EM\/(?:0\.6-1|1-2|2-4|4-8)MK)\/[0-9]{8}T(?:00|12)\.fits)$/;
const pngPattern = /^v1\.2\/png\/(?:(?:(?:EUV_synoptic|AIA_synoptic)\/(?:094|131|171|193|211|304|335)|Weighted_Temperature|EM\/(?:0\.6-1|1-2|2-4|4-8)MK)\/[0-9]{8}T(?:00|12)\.png|EUI\/(174|304)\/solo_L1_eui-fsi\1-image_[0-9]{8}T(?:00|11|12|23)[0-9]{7}_V[0-9]{2}\.png)$/;

export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname.slice(1);
    const preview = pngPattern.test(path) || png14.test(path);
    if (!preview && !keyPattern.test(path) && !fits14.test(path)) return new Response("Not found", { status: 404 });
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
    }
    // Public product names are independent of the immutable v1.2 object keys.
    const key = path.startsWith("v1.4/") ? path : path.replace("/EUV_synoptic/", "/AIA_synoptic/");
    const headOnly = request.method === "HEAD";
    const range = request.headers.get("Range");
    if (range && !/^bytes=(?:\d+-\d*|-\d+)$/.test(range)) {
      return new Response(null, {status: 416});
    }
    let object;
    try {
      object = headOnly ? await env.FITS.head(key) :
        await env.FITS.get(key, range ? { range: request.headers } : {});
    } catch (err) {
      if (range && String(err).includes("10039")) return new Response(null, {status:416});
      throw err;
    }
    if (!object) return new Response("Not found", {status:404});
    const headers = new Headers({
      "Content-Type": preview ? "image/png" : "application/fits",
      "Content-Disposition": (preview ? "inline" : "attachment") + '; filename="' + key.split("/").pop() + '"',
      "Content-Length": String(object.size),
      "ETag": object.httpEtag,
      "Last-Modified": object.uploaded.toUTCString(),
      "Cache-Control": "public, max-age=86400",
      "X-Content-Type-Options": "nosniff",
      "Accept-Ranges": "bytes",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Expose-Headers": "ETag, X-Checksum-SHA256, Content-Range"
    });
    if (object.customMetadata?.sha256) headers.set("X-Checksum-SHA256", object.customMetadata.sha256);
    if (request.headers.get("If-None-Match") === object.httpEtag) {
      headers.delete("Content-Length");
      return new Response(null, {status:304, headers});
    }
    if (range && object.range && !headOnly) {
      const { offset, length } = object.range;
      headers.set("Content-Range", "bytes " + offset + "-" + (offset + length - 1) + "/" + object.size);
      headers.set("Content-Length", String(length));
      return new Response(object.body, {status:206, headers});
    }
    return new Response(headOnly ? null : object.body, {headers});
  }
};
