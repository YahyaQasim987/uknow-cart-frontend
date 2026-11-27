// Generate a self-signed SSL certificate for localhost development
const { execSync } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const outDir = __dirname;
const keyPath = path.join(outDir, 'localhost-key.pem');
const certPath = path.join(outDir, 'localhost-cert.pem');

// Generate RSA key pair
const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', {
  modulusLength: 2048,
});

// Self-signed certificate using Node.js built-in (requires Node 15+)
// We'll use the forge-free approach with node:crypto X509Certificate
// Node 20+ has crypto.X509Certificate but not creation API, so we use a manual DER approach

// Simpler approach: use Node's TLS createSecureContext test with generateKeyPairSync
// Actually, the simplest cross-platform way without openssl is to use a small inline script

const forge = (() => {
  // Build a minimal self-signed cert using raw ASN.1/DER encoding
  // This avoids any external dependency

  function encodeDERLength(len) {
    if (len < 0x80) return Buffer.from([len]);
    if (len < 0x100) return Buffer.from([0x81, len]);
    return Buffer.from([0x82, (len >> 8) & 0xff, len & 0xff]);
  }

  function derSequence(...parts) {
    const body = Buffer.concat(parts);
    return Buffer.concat([Buffer.from([0x30]), encodeDERLength(body.length), body]);
  }

  function derSet(...parts) {
    const body = Buffer.concat(parts);
    return Buffer.concat([Buffer.from([0x31]), encodeDERLength(body.length), body]);
  }

  function derOID(oid) {
    const parts = oid.split('.').map(Number);
    const bytes = [40 * parts[0] + parts[1]];
    for (let i = 2; i < parts.length; i++) {
      let v = parts[i];
      if (v >= 0x80) {
        const enc = [];
        enc.push(v & 0x7f);
        v >>= 7;
        while (v > 0) {
          enc.push(0x80 | (v & 0x7f));
          v >>= 7;
        }
        enc.reverse();
        bytes.push(...enc);
      } else {
        bytes.push(v);
      }
    }
    const buf = Buffer.from(bytes);
    return Buffer.concat([Buffer.from([0x06]), encodeDERLength(buf.length), buf]);
  }

  function derUTF8String(str) {
    const buf = Buffer.from(str, 'utf8');
    return Buffer.concat([Buffer.from([0x0c]), encodeDERLength(buf.length), buf]);
  }

  function derPrintableString(str) {
    const buf = Buffer.from(str, 'ascii');
    return Buffer.concat([Buffer.from([0x13]), encodeDERLength(buf.length), buf]);
  }

  function derIA5String(str) {
    const buf = Buffer.from(str, 'ascii');
    return Buffer.concat([Buffer.from([0x16]), encodeDERLength(buf.length), buf]);
  }

  function derInteger(value) {
    if (Buffer.isBuffer(value)) {
      // Ensure positive (prefix 0x00 if high bit set)
      if (value[0] & 0x80) value = Buffer.concat([Buffer.from([0x00]), value]);
      return Buffer.concat([Buffer.from([0x02]), encodeDERLength(value.length), value]);
    }
    // small int
    const buf = Buffer.alloc(1);
    buf.writeUInt8(value);
    return Buffer.concat([Buffer.from([0x02, 0x01]), buf]);
  }

  function derBitString(data) {
    // unused bits = 0
    const body = Buffer.concat([Buffer.from([0x00]), data]);
    return Buffer.concat([Buffer.from([0x03]), encodeDERLength(body.length), body]);
  }

  function derOctetString(data) {
    return Buffer.concat([Buffer.from([0x04]), encodeDERLength(data.length), data]);
  }

  function derContextTag(tag, data, constructed = true) {
    const t = constructed ? (0xa0 | tag) : (0x80 | tag);
    return Buffer.concat([Buffer.from([t]), encodeDERLength(data.length), data]);
  }

  function derUTCTime(date) {
    const y = date.getUTCFullYear() % 100;
    const str = [
      y.toString().padStart(2, '0'),
      (date.getUTCMonth() + 1).toString().padStart(2, '0'),
      date.getUTCDate().toString().padStart(2, '0'),
      date.getUTCHours().toString().padStart(2, '0'),
      date.getUTCMinutes().toString().padStart(2, '0'),
      date.getUTCSeconds().toString().padStart(2, '0'),
      'Z'
    ].join('');
    const buf = Buffer.from(str, 'ascii');
    return Buffer.concat([Buffer.from([0x17]), encodeDERLength(buf.length), buf]);
  }

  function derGeneralizedTime(date) {
    const str = [
      date.getUTCFullYear().toString(),
      (date.getUTCMonth() + 1).toString().padStart(2, '0'),
      date.getUTCDate().toString().padStart(2, '0'),
      date.getUTCHours().toString().padStart(2, '0'),
      date.getUTCMinutes().toString().padStart(2, '0'),
      date.getUTCSeconds().toString().padStart(2, '0'),
      'Z'
    ].join('');
    const buf = Buffer.from(str, 'ascii');
    return Buffer.concat([Buffer.from([0x18]), encodeDERLength(buf.length), buf]);
  }

  return {
    derSequence, derSet, derOID, derUTF8String, derPrintableString,
    derIA5String, derInteger, derBitString, derOctetString,
    derContextTag, derUTCTime, derGeneralizedTime, encodeDERLength
  };
})();

// Export private key as PEM
const keyPem = privateKey.export({ type: 'pkcs8', format: 'pem' });
fs.writeFileSync(keyPath, keyPem);

// Get public key DER for embedding in cert
const pubDer = publicKey.export({ type: 'spki', format: 'der' });

// Build X.509 v3 self-signed certificate
const {
  derSequence, derSet, derOID, derUTF8String,
  derInteger, derBitString, derOctetString,
  derContextTag, derUTCTime
} = forge;

// Serial number
const serial = crypto.randomBytes(16);
serial[0] &= 0x7f; // positive

// Issuer / Subject: CN=localhost
const cnAttr = derSequence(
  derOID('2.5.4.3'), // CN
  derUTF8String('localhost')
);
const rdnCN = derSet(cnAttr);
const issuer = derSequence(rdnCN);
const subject = issuer; // self-signed

// Validity
const notBefore = new Date();
const notAfter = new Date();
notAfter.setFullYear(notAfter.getFullYear() + 10);
const validity = derSequence(
  derUTCTime(notBefore),
  derUTCTime(notAfter)
);

// Algorithm: SHA-256 with RSA
const sha256WithRSA = derSequence(
  derOID('1.2.840.113549.1.1.11'), // sha256WithRSAEncryption
  Buffer.from([0x05, 0x00]) // NULL
);

// Extensions
// Subject Alternative Name: DNS:localhost, IP:127.0.0.1
const sanDNS = Buffer.concat([Buffer.from([0x82]), forge.encodeDERLength(9), Buffer.from('localhost')]);
const ip127 = Buffer.from([0x87, 0x04, 127, 0, 0, 1]);
const sanValue = derOctetString(derSequence(sanDNS, ip127));
const sanExt = derSequence(
  derOID('2.5.29.17'), // subjectAltName
  sanValue
);

// Basic Constraints: CA=false
const bcValue = derOctetString(derSequence());
const bcExt = derSequence(
  derOID('2.5.29.19'),
  bcValue
);

const extensions = derContextTag(3, derSequence(sanExt, bcExt));

// Version: v3
const version = derContextTag(0, derInteger(2));

// TBSCertificate
const tbs = derSequence(
  version,
  derInteger(serial),
  sha256WithRSA,
  issuer,
  validity,
  subject,
  pubDer,
  extensions
);

// Sign the TBSCertificate
const signer = crypto.createSign('SHA256');
signer.update(tbs);
const signature = signer.sign(privateKey);

// Final certificate
const cert = derSequence(
  tbs,
  sha256WithRSA,
  derBitString(signature)
);

// Write PEM
const certB64 = cert.toString('base64');
const certPem = '-----BEGIN CERTIFICATE-----\n' +
  certB64.match(/.{1,64}/g).join('\n') +
  '\n-----END CERTIFICATE-----\n';
fs.writeFileSync(certPath, certPem);

console.log('SSL certificate generated:');
console.log('  Key:  ' + keyPath);
console.log('  Cert: ' + certPath);
