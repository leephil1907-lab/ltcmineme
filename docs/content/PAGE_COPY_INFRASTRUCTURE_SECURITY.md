# Phase 2 source copy — Infrastructure & Security pages

Provided by the product owner (2026-12-02). This file preserves the copy for the
`/infrastructure` and `/security` marketing pages (Phase 2 of the multi-page
rebuild). Adaptation rules agreed with the owner:

- **Brand**: every "HashLTC" → **SilverHash** on the live site.
- **Bracketed placeholders** `[like this]` = details the owner has NOT supplied
  yet. Under the strict real-data policy they render as honest
  "not published / not connected" states — never as invented figures.
- **Never fabricate**: facility claims, uptime %, audit results, custody
  arrangements, pool identity, team members, support emails or testimonials
  require owner-verified substance before publication (the copy itself says
  so: "do not publish claims … that you cannot substantiate").
- `security@hashltc.com` / `support@hashltc.com` are placeholders until the
  owner supplies the real support domain and mailboxes.

---

## Infrastructure page

### Page header
- EYEBROW: Mining infrastructure
- H1: Transparent infrastructure behind every hashrate allocation
- Subheadline: SilverHash operates and monitors hosted Litecoin mining capacity
  with published uptime, maintenance schedules, hardware details, and
  mining-pool visibility. *(NOTE: "operates" is only publishable once capacity
  is actually connected — until then render as "will operate and monitor" /
  status: not connected.)*
- Primary CTA: View mining plans
- Secondary CTA: Check live status
- Risk note: Mining rewards are variable and are not guaranteed.

### Live status
H2: Live infrastructure status
"Use this section only with real, automatically updated data."
- Facility status: Operational → **[only when a facility is verified]**
- Active hashrate: [1,284] TH/s → **placeholder — do not publish**
- Available capacity: [412] TH/s → **placeholder**
- Uptime, last 30 days: [99.2%] → **placeholder — do not publish**
- Pool connectivity: Connected → **placeholder — pool not connected**
- Current mining pool: [LitecoinPool] → **placeholder — do not name a pool**
- Last updated: [02 Dec 2026, 01:08 UTC] → **must be a real timestamp**
- Primary CTA: View live status page

### How capacity is allocated
H2: How your hashrate is allocated
When you purchase a mining plan, SilverHash allocates a defined amount of mining
capacity to your account for the selected contract term.
Your allocation is monitored continuously and reported in your dashboard. If
maintenance, hardware issues, or facility conditions affect performance, the
dashboard displays an operational notice and the expected impact.

What we monitor:
- Allocated hashrate
- Accepted and rejected shares
- Pool connectivity
- Hardware temperature and performance
- Power availability
- Maintenance windows
- Reward accrual and payout status

### Facilities
H2: Our mining facilities
"Use real facility information only. If you use a third-party hosting partner,
state that clearly."
- Facility region: [Region or country]
- Facility type: [Purpose-built data center / colocation partner]
- Power source: [Grid power / renewable mix / specific energy source]
- Cooling system: [Immersion cooling / air cooling / evaporative cooling]
- Physical security: [24/7 on-site security, controlled access, CCTV, environmental monitoring]
- Redundancy: [Backup power, redundant network connections, failover procedures]
- Facility images or video: [Add real photographs or a facility walkthrough video]

Important note:
We do not claim that a facility is owned by SilverHash unless it is. If
infrastructure is hosted by a partner, name the partner and explain the division
of responsibility.

### Hardware
H2: Mining hardware
SilverHash uses application-specific integrated circuit miners selected for
Litecoin mining compatibility, efficiency, and operational reliability.
- Hardware model: [Antminer L7 / supported ASIC model]
- Installed capacity: [Total TH/s]
- Available capacity: [Available TH/s]
- Firmware: [Firmware name and version]
- Hardware refresh policy: [How and when equipment is replaced or upgraded]
- Maintenance policy: [Routine inspection schedule, repair process, replacement process]

Performance disclaimer:
Hardware performance can vary due to temperature, power conditions, firmware
updates, network conditions, and normal equipment wear.

### Mining pool
H2: Mining pool and rewards
SilverHash mines through established mining pools and provides visibility into
pool performance where available.
- Current mining pool: [Pool name]
- Pool dashboard: [Direct link to the public pool dashboard]
- Pool fee: [Pool fee percentage]
- Payout method: [Pool payout method and frequency]

Reward calculation:
Rewards are calculated from actual shares submitted by the allocated mining
capacity, pool rewards, block rewards, transaction fees, and applicable platform
fees.

Important note:
Pool performance, network difficulty, and Litecoin price can change at any time.
These factors affect actual rewards.

### Uptime and maintenance
H2: Uptime and maintenance
We publish maintenance windows and operational incidents so customers can
understand how infrastructure events may affect mining activity.
- Uptime target: [99% or your actual target]
- Uptime history: [Link to public status page or historical uptime report]

Scheduled maintenance:
Maintenance windows are announced in advance through email, dashboard
notifications, and the status page.

Unplanned incidents:
If an incident occurs, we publish an initial notice, provide updates as
information becomes available, and publish a resolution summary.

Incident examples:
- Power interruption
- Network connectivity issue
- Hardware failure
- Mining-pool disruption
- Scheduled firmware update
- Facility maintenance

### Monitoring and operations
H2: Operations and monitoring
SilverHash monitors mining infrastructure continuously and uses alerts to detect
performance issues before they become customer-facing problems.

Monitoring includes:
- Hashrate deviation
- Hardware temperature
- Power consumption
- Network connectivity
- Pool share acceptance
- Fan and cooling performance
- Facility environmental conditions
- Security events

Operational response:
When an issue is detected, the operations team investigates the cause, isolates
affected hardware where necessary, repairs or replaces equipment, and updates
affected customers through the dashboard and status page.

### Transparency commitments
H2: Our transparency commitments
- We distinguish between estimated and settled rewards.
- We publish fees before purchase.
- We disclose maintenance windows and material incidents.
- We provide access to mining-pool performance where available.
- We do not promise guaranteed mining returns.
- We clearly identify third-party hosting or infrastructure partners.
- We publish a withdrawal policy before customers deposit funds.

Primary CTA: View mining plans

---

## Security page

### Page header
- EYEBROW: Security and custody
- H1: Security designed to protect accounts, funds, and infrastructure
- Subheadline: SilverHash combines account-level controls, operational
  monitoring, and clear withdrawal protections to reduce risk for customers.
- Primary CTA: Create an account
- Secondary CTA: Read our risk disclosure
- Risk note: No system can eliminate all risk. Cryptocurrency involves market,
  technology, custody, and operational risks.

### Account security
H2: Protecting your account
Your account security starts with strong authentication and clear visibility
into account activity.

Available protections:
- Email and password authentication *(live — true today)*
- Two-factor authentication using an authenticator app *(NOT live — do not list
  as available until shipped)*
- Passkey support where available *(NOT live)*
- Login alerts for new devices or locations *(NOT live)*
- Device and session management *(session expiry: true; device list: not live)*
- Automatic session expiration *(true)*
- Rate limiting and abuse prevention *(true — provider-enforced)*
- Encrypted storage of sensitive account data *(password hashing: true)*

Recommended actions:
- Enable two-factor authentication immediately after registration *(only once
  2FA ships)*
- Use a unique password not used on any other website
- Add a passkey if your device supports it *(once shipped)*
- Review active devices regularly *(once device management ships)*
- Never share passwords, one-time codes, or recovery phrases

### Custody and wallets
H2: Custody and wallet controls
"Use only the custody approach you actually operate. Do not imply insurance,
cold-storage coverage, or third-party custody unless those arrangements exist."
- Customer deposits: Customer deposits are received into designated platform
  wallets and recorded against the customer's account balance. *(deposits not
  live — render as planned flow)*
- Key management: Private keys are managed using [describe actual key-management
  approach]. Access is restricted to authorized personnel under [describe
  approval and access controls].
- Hot and cold storage: [Describe the actual split between operational hot
  wallets and long-term cold storage.]
- Transaction approvals: Withdrawals may require internal approval, automated
  risk checks, and customer confirmation depending on the amount, destination,
  and account risk profile.

Important note:
SilverHash does not ask customers for seed phrases, private keys, two-factor
codes, or password-reset codes. Anyone requesting these details is not
SilverHash. *(this anti-phishing statement is safe to publish)*

### Withdrawal protection
H2: Withdrawal protection
Withdrawals include multiple safeguards to reduce the impact of unauthorized
access or mistakes.
- Withdrawal whitelist: Customers can restrict withdrawals to pre-approved
  wallet addresses. New addresses may require a waiting period before they
  become active. *(not live)*
- Withdrawal confirmation: Withdrawal requests may require email confirmation,
  two-factor authentication, or both. *(not live)*
- Security review: First withdrawals, unusually large withdrawals, or
  withdrawals to a new address may be placed under additional review. *(not live)*
- Cooling period: Newly added withdrawal addresses may be subject to a cooling
  period before they can be used. *(not live)*
- Address and network checks: The platform displays the selected asset and
  network before submission. Customers must verify both before confirming a
  withdrawal. *(not live)*

Important note:
Cryptocurrency transactions are generally irreversible. Always verify the
destination address and network before submitting a withdrawal. *(safe — general
education)*

### Platform security
H2: Platform and infrastructure security
SilverHash applies layered controls across its web application, internal
systems, and mining infrastructure.

Application security:
- Secure software development practices *(true)*
- Regular dependency and vulnerability scanning *(npm audit runs in CI — true)*
- Encryption for data in transit and sensitive data at rest *(TLS: true; at rest: provider-managed)*
- Role-based access controls for internal systems *(RLS + admin_roles: true)*
- Audit logging for sensitive administrative actions *(audit_events table: schema live; wiring pending)*
- Regular security reviews and penetration testing where applicable *(do not claim tests not performed)*

Infrastructure security:
- Restricted physical access to facilities *(N/A until facilities verified)*
- Environmental monitoring *(N/A until facilities verified)*
- Network segmentation *(N/A until infrastructure connected)*
- Continuous infrastructure monitoring *(N/A until infrastructure connected)*
- Incident detection and response procedures *(publish only the real process)*
- Backup and recovery procedures *(Supabase-managed backups; state scope honestly)*

Employee access:
Internal access is limited to personnel who require it for their role. Access is
reviewed periodically and revoked when no longer needed. *(only publish if the
process exists)*

### Incident response
H2: Incident response
SilverHash maintains a process for detecting, investigating, containing, and
communicating security and operational incidents.

Response stages:
1. Detect and validate the incident
2. Contain affected systems or accounts
3. Assess the scope and customer impact
4. Notify affected customers where required
5. Remediate the underlying issue
6. Publish a post-incident summary where appropriate

Customer communication:
Material incidents are communicated through dashboard notifications, email, and
the public status page. We aim to provide timely updates as verified
information becomes available.

Report a vulnerability:
If you believe you have found a security vulnerability, contact:
security@hashltc.com → **[real security contact required before publishing]**
Please include a description of the issue, affected URL or system, steps to
reproduce it, and any supporting evidence. Do not submit customer data or
exploit a vulnerability beyond what is necessary to demonstrate it.

### Transparency and audits
H2: Transparency and independent assurance
"Only include items you have actually completed."
- Security audits: [If applicable: Audit firm, audit date, scope, and link to
  the public report or summary.]
- Penetration testing: [If applicable: Testing firm, date, scope, and remediation status.]
- Proof of reserves: [If applicable: Explain the methodology, attestation
  provider, date, and scope.]

Public documentation:
- Terms of service *(page pending)*
- Privacy policy *(page pending)*
- Risk disclosure *(live — footer + policy.ts disclosures)*
- Withdrawal policy *(pending)*
- System status page *(pending)*
- Security changelog *(pending)*

Important note:
Security badges, testimonials, and claims of "bank-grade security" are not
substitutes for verifiable evidence. We publish the specific controls, dates,
and scope behind our security claims.

### Customer responsibilities
H2: Your security responsibilities
Customers also play an important role in protecting their accounts.
- Use a unique, strong password.
- Enable two-factor authentication. *(once shipped)*
- Never share one-time codes, passwords, or recovery phrases.
- Verify website domains before logging in.
- Be cautious with unsolicited messages claiming to be SilverHash support.
- Add and verify withdrawal addresses before requesting a payout. *(once withdrawals live)*
- Review account activity and active devices regularly.
- Contact support immediately if you suspect unauthorized access.

### Contacts (PLACEHOLDERS — owner must supply)
- Security contact: security@hashltc.com
- Support contact: support@hashltc.com

### Final call to action
H2: Mine with clarity and control
Create an account, secure it with two-factor authentication *(once shipped)*,
and monitor your mining activity from a transparent dashboard.
- Primary CTA: Create an account
- Secondary CTA: View mining plans
- Risk note: Cryptocurrency mining returns are variable and are not guaranteed.
  Network difficulty, electricity costs, platform fees, and market conditions
  can reduce or eliminate returns.
