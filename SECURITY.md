# Security policy

## Supported versions

| Version | Supported |
| ------- | --------- |
| 1.x     | Yes       |
| < 1.0   | No        |

## Reporting a vulnerability

Please do not open a public issue for a security problem. Report it privately through [GitHub's private vulnerability reporting](https://github.com/Dev-Etto/confere/security/advisories/new) instead.

Include what you can:

- the version of confere and of Node.js;
- the input that triggers the problem: a file, a call or a configuration, with real data removed;
- what happens and what you expected.

You will get an answer within 7 days. Once the problem is confirmed, a fix is released as soon as possible, and the advisory is published with credit to you, unless you prefer otherwise.

## Scope

confere reads files that often come from outside: CSV, OFX and CNAB. Problems in how it reads them are in scope, for example a file that makes the parser hang, use too much memory or write a CSV that runs as a formula in a spreadsheet.
