const keyPattern = /^v1\.2\/(?:(?:AIA_synoptic\/(?:094|131|171|193|211|304|335)|Weighted_Temperature|EM\/(?:0\.6-1|1-2|2-4|4-8)MK)\/[0-9]{8}T(?:00|06|12|18)\.fits|EUI\/(174|304)\/solo_L1_eui-fsi\1-image_[0-9]{8}T[0-9]{9}_V[0-9]{2}\.fits)$/;

export default {
  async fetch(request, env) {
    const key = new URL(request.url).pathname.slice(1);
    if (!keyPattern.test(key)) return new Response("Not found", { status: 404 });
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
    }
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
      "Content-Type": "application/fits",
      "Content-Disposition": 'attachment; filename="' + key.split("/").pop() + '"',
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
