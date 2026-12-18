# Trust, integrity and revocation

**How does Vix know that a downloaded package is authentic?** It checks more than the download connection. These layers protect different parts of acquisition; none audits package source code for defects or malicious behavior.

1. HTTPS verifies the server connection and certificate chain.
2. The CLI authenticates Registry metadata with Ed25519 signatures and a trusted authority.
3. In Vix 3.0.2, the official Registry's recovery public trust anchor is built into the CLI. A recovery-signed trust manifest authorizes operational signing keys and key transitions.
4. Acquired content is checked against its SHA-256 content identity recorded in authenticated metadata and `vix.lock`.
5. Online locked installation refreshes relevant authenticated version lifecycle state. A revoked release remains rejected even if bytes are cached.

Transport authentication is not metadata authentication. A valid TLS certificate does not make an arbitrary signing key trustworthy. A matching hash proves content identity relative to a trusted expected digest; it does not prove that a library is safe, portable or correctly licensed. Review publisher metadata and source yourself.

## Official and private trust

An ordinary Vix 3.0.2 installation does not need a hand-written `registries.toml` or a manually configured official recovery key. A private Registry needs routing plus independently verified public signing or recovery keys. Obtain keys through an authenticated operator channel, not from an unauthenticated Registry response. The CLI fails on malformed explicit configuration instead of silently falling back.

On qualified Linux hosts, Vix 3.0.2 finds a usable system CA bundle when neither `SSL_CERT_FILE` nor `SSL_CERT_DIR` is set. Explicit settings take precedence. A missing CA store, untrusted chain or wrong hostname still fails closed. Repair TLS trust or the endpoint; do not disable verification. A disconnected client cannot learn a new revocation, but does not forget one already authenticated locally.

Read [private Registry setup](/docs/private), [version lifecycle](/docs/versions) and the [Toolchain Registry trust guide](https://vixcpp.com/docs/toolchain/registry/) for the detailed policy.
