import { createHash, createHmac } from "node:crypto";

const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

const hmac = (key: string | Buffer, value: string) =>
  createHmac("sha256", key).update(value).digest();

const encode = (value: string) =>
  encodeURIComponent(value).replace(
    /[!'()*]/gu,
    (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
  );

/**
 * Whether a request carries the signature AWS's rules give for what is sent:
 * the method, host, path, query and signed headers. Written from the
 * specification rather than with the signer under test. Bodies are not signed.
 * https://docs.aws.amazon.com/AmazonS3/latest/API/sig-v4-header-based-auth.html
 * https://docs.aws.amazon.com/AmazonS3/latest/API/sigv4-query-string-auth.html
 */
export const isSigned = (
  request: {
    readonly method: string;
    readonly url: string;
    readonly headers: Readonly<Record<string, string | undefined>>;
  },
  secret: string,
): boolean => {
  const url = new URL(request.url);

  // In the query of a presigned URL, or in the header
  // `AWS4-HMAC-SHA256 Credential=…, SignedHeaders=…, Signature=…`.
  const parameter = (name: string) =>
    url.searchParams.get(`X-Amz-${name}`) ??
    new RegExp(`${name}=([^,]+)`, "u").exec(request.headers["authorization"] ?? "")?.[1] ??
    "";

  const scope = parameter("Credential").split("/").slice(1);
  const [date = "", region = "", service = "", terminator = ""] = scope;

  const canonical = [
    request.method,
    url.pathname
      .split("/")
      .map((segment) => encode(decodeURIComponent(segment)))
      .join("/"),
    [...url.searchParams]
      .flatMap(([name, value]) =>
        name === "X-Amz-Signature" ? [] : [`${encode(name)}=${encode(value)}`],
      )
      .sort((a, b) => (a < b ? -1 : 1))
      .join("&"),
    ...parameter("SignedHeaders")
      .split(";")
      .map((name) => `${name}:${name === "host" ? url.host : request.headers[name]}`),
    "",
    parameter("SignedHeaders"),
    request.headers["x-amz-content-sha256"] ?? "UNSIGNED-PAYLOAD",
  ].join("\n");

  const time = url.searchParams.get("X-Amz-Date") ?? request.headers["x-amz-date"];
  const message = ["AWS4-HMAC-SHA256", time, scope.join("/"), sha256(canonical)].join("\n");
  const key = [region, service, terminator].reduce(hmac, hmac(`AWS4${secret}`, date));

  return hmac(key, message).toString("hex") === parameter("Signature");
};
