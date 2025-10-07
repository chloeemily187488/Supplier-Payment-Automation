# Supplier Payment Automation - Just-in-Time Inventory Financing

A decentralized smart contract solution built on the Stacks blockchain for automating supplier payments and enabling just-in-time inventory financing. This contract streamlines B2B transactions, reduces payment delays, and provides working capital solutions for supply chain participants.

## 🌟 Overview

The Supplier Payment Automation contract creates a trustless, automated system for managing invoices, payments, and financing in supply chain operations. It incentivizes early payments, penalizes late payments, and provides transparent tracking of all transactions.

## ✨ Key Features

### For Buyers (Retailers/Manufacturers)
- **Credit Line Management**: Operate with pre-approved credit limits
- **Invoice Approval Workflow**: Review and approve supplier invoices
- **Early Payment Incentives**: Earn 2% discount for early payments
- **Automated Payment Scheduling**: Set and forget payment execution
- **Delivery Confirmation**: Track and confirm received goods with quality scores
- **Relationship Management**: Build trust scores with regular suppliers
- **Payment Analytics**: Track spending, payment history, and credit utilization

### For Suppliers
- **Invoice Creation**: Generate digital invoices with detailed item tracking
- **Instant Payment Notification**: Real-time payment status updates
- **Delivery Tracking**: Record deliveries with proof of shipment
- **Working Capital Access**: Obtain financing agreements for cash flow
- **Reputation Building**: Build reliability scores through on-time delivery
- **Revenue Analytics**: Track total received, pending invoices, and payment trends

### Platform Features
- **Decentralized & Transparent**: All transactions recorded on-chain
- **Automated Fee Distribution**: Smart contract handles all payment splits
- **Credit Risk Management**: Built-in credit limits and usage tracking
- **Incentive Alignment**: Rewards early payments, penalizes late payments
- **Multi-Party Verification**: Admin verification for trusted participants
- **Comprehensive Audit Trail**: Complete payment and delivery history

## 📊 Fee Structure

| Fee Type | Rate | Description |
|----------|------|-------------|
| Platform Fee | 0.5% (50 bps) | Deducted from each payment |
| Early Payment Discount | 2% (200 bps) | Reward for paying before deadline |
| Late Payment Penalty | 1% (100 bps) | Penalty for paying after due date |

### Payment Timeline Example

```
Invoice Created: Block 1000
├─ Early Payment Deadline: Block 1072 (half of payment term)
├─ Due Date: Block 1144 (full payment term)
└─ Grace Period: Block 2584 (10 days after due date)

Pay before Block 1072: Get 2% discount ✨
Pay between 1072-1144: Pay full amount ✓
Pay after Block 1144: Pay 1% penalty ⚠️
After Block 2584: Invoice expires ❌
```

## 🚀 Getting Started

### Prerequisites
- Stacks wallet (Hiro Wallet, Xverse, etc.)
- STX tokens for transactions
- Understanding of supply chain financing concepts

### Installation & Deployment

1. **Clone the repository**
```bash
git clone <repository-url>
cd supplier-payment-automation
```

2. **Deploy the contract**
```bash
clarinet contract deploy supplier-payment --testnet
```

3. **Run tests**
```bash
npm test
```

## 📖 Usage Guide

### For Buyers

#### 1. Register as a Buyer
```clarity
(contract-call? .supplier-payment register-buyer 
    u"Your Company Name"
    u5000000000  ;; Requested credit limit (5000 STX)
)
```

#### 2. Approve an Invoice
```clarity
(contract-call? .supplier-payment approve-invoice u1)
```

#### 3. Pay an Invoice
```clarity
(contract-call? .supplier-payment pay-invoice u1)
```

#### 4. Schedule Automated Payment
```clarity
(contract-call? .supplier-payment create-payment-schedule
    u1           ;; invoice-id
    u144         ;; scheduled-date (block height)
    true         ;; auto-pay enabled
)
```

#### 5. Confirm Delivery
```clarity
(contract-call? .supplier-payment confirm-delivery
    u1           ;; delivery-id
    u95          ;; quality-score (0-100)
)
```

#### 6. Check Available Credit
```clarity
(contract-call? .supplier-payment get-available-credit tx-sender)
```

### For Suppliers

#### 1. Register as a Supplier
```clarity
(contract-call? .supplier-payment register-supplier
    u"Your Company Name"
    u"Manufacturing"  ;; business-type
)
```

#### 2. Create an Invoice
```clarity
(contract-call? .supplier-payment create-invoice
    'ST2CY5V39NHDPWSXMW9QDT3HC3GD6Q6XX4CFRK9AG  ;; buyer principal
    u1000000                                      ;; amount
    "INV-2024-001"                                ;; invoice-number
    u"Electronic components for production"       ;; description
    "PO-2024-567"                                 ;; purchase-order-ref
    u144                                          ;; payment-terms (blocks)
    (list u"Resistors" u"Capacitors" u"ICs")     ;; inventory-items
    u500                                          ;; quantity
    u2000                                         ;; unit-price
)
```

#### 3. Record a Delivery
```clarity
(contract-call? .supplier-payment record-delivery
    u1                                            ;; invoice-id
    (list u"Item A" u"Item B" u"Item C")         ;; items-delivered
    u500                                          ;; quantity-delivered
    "tracking-hash-abc123"                        ;; tracking-hash
)
```

#### 4. Establish Business Relationship
```clarity
(contract-call? .supplier-payment establish-relationship
    'ST2CY5V39NHDPWSXMW9QDT3HC3GD6Q6XX4CFRK9AG  ;; supplier
    u144                                          ;; credit-terms
)
```

### For Financiers

#### Create Financing Agreement
```clarity
(contract-call? .supplier-payment create-financing-agreement
    'ST2NEB84ASENDXKYGJPQW86YXQCEFEX2ZQPG87ND  ;; supplier
    u10000000                                     ;; credit-amount
    u500                                          ;; interest-rate-bps (5%)
    u1440                                         ;; term-blocks (~10 days)
)
```

### Admin Functions

#### Verify Buyer/Supplier
```clarity
(contract-call? .supplier-payment verify-buyer 
    'ST2CY5V39NHDPWSXMW9QDT3HC3GD6Q6XX4CFRK9AG
)

(contract-call? .supplier-payment verify-supplier
    'ST2NEB84ASENDXKYGJPQW86YXQCEFEX2ZQPG87ND
)
```

#### Update Credit Limit
```clarity
(contract-call? .supplier-payment update-credit-limit
    'ST2CY5V39NHDPWSXMW9QDT3HC3GD6Q6XX4CFRK9AG
    u10000000000  ;; new-limit
)
```

#### Update Platform Fee
```clarity
(contract-call? .supplier-payment update-platform-fee u100)  ;; 1%
```

## 🔐 Security Features

### Payment Security
- **Atomic Transactions**: Payments only execute if all conditions are met
- **Escrow Mechanism**: Contract holds funds during transfer
- **Credit Limit Enforcement**: Prevents over-extension of credit
- **Double Payment Prevention**: Invoice can only be paid once
- **Grace Period**: 10-day window before invoice expiration

### Access Control
- **Role-Based Permissions**: Buyers, suppliers, and admins have distinct capabilities
- **Ownership Verification**: Only invoice parties can take relevant actions
- **Verification System**: Admin approval required for trusted status
- **Status Management**: Active/inactive toggles for account control

### Data Integrity
- **Immutable Records**: All transactions permanently recorded on-chain
- **Comprehensive Audit Trail**: Full history of invoices, payments, and deliveries
- **Quality Tracking**: Delivery quality scores for supplier evaluation
- **Relationship Metrics**: Trust scores based on transaction history

## 💼 Use Cases

### 1. Manufacturing Supply Chain
**Scenario**: Electronics manufacturer with multiple component suppliers

**Benefits**:
- Automated payment to suppliers upon delivery confirmation
- Early payment discounts improve cash flow for suppliers
- Credit lines enable just-in-time inventory without cash tie-up
- Quality tracking ensures consistent supplier performance

### 2. Retail Distribution
**Scenario**: Retail chain with seasonal inventory needs

**Benefits**:
- Schedule payments to align with sales cycles
- Build trusted supplier relationships with payment history
- Access working capital through financing agreements
- Reduce administrative overhead with automated workflows

### 3. Construction Projects
**Scenario**: General contractor coordinating multiple subcontractors

**Benefits**:
- Track deliveries and payments for multiple vendors
- Milestone-based payment automation
- Quality scores for subcontractor evaluation
- Transparent payment timeline for all parties

### 4. Food & Beverage Supply
**Scenario**: Restaurant chain with daily fresh produce suppliers

**Benefits**:
- Fast payment processing for perishable goods
- Early payment discounts for regular suppliers
- Delivery confirmation with quality assessment
- Credit management for predictable cash flow

## 📊 Data Models

### Buyer Profile
```clarity
{
    company-name: string,
    credit-limit: uint,
    credit-used: uint,
    total-invoices: uint,
    total-paid: uint,
    payment-rating: uint (0-100),
    verified: bool,
    active: bool,
    registration-block: uint
}
```

### Supplier Profile
```clarity
{
    company-name: string,
    business-type: string,
    total-invoices: uint,
    total-received: uint,
    average-delivery-time: uint,
    reliability-score: uint (0-100),
    verified: bool,
    active: bool,
    registration-block: uint
}
```

### Invoice Structure
```clarity
{
    supplier: principal,
    buyer: principal,
    amount: uint,
    invoice-number: string,
    description: string,
    purchase-order-ref: string,
    issue-date: uint,
    due-date: uint,
    payment-date: optional uint,
    status: string,
    payment-terms: uint,
    early-payment-deadline: uint,
    inventory-items: list,
    quantity: uint,
    unit-price: uint,
    discount-applied: uint,
    penalty-applied: uint,
    final-amount: uint
}
```

## 🔄 Invoice Lifecycle

```
1. CREATED
   ├─ Supplier creates invoice
   └─ Buyer credit is reserved
   
2. PENDING
   ├─ Awaiting buyer approval
   └─ Buyer can approve or reject
   
3. APPROVED
   ├─ Ready for payment
   ├─ Payment can be scheduled
   └─ Delivery tracking begins
   
4. PAID
   ├─ Payment executed
   ├─ Funds transferred to supplier
   ├─ Credit released
   └─ History recorded
   
5. REJECTED
   ├─ Buyer rejects invoice
   └─ Credit released back to buyer
```

## 📈 Analytics & Reporting

### Available Metrics

**For Buyers:**
- Credit utilization rate
- Average payment delay
- Total spending by supplier
- Early payment discount savings
- Payment rating trend

**For Suppliers:**
- Revenue by buyer
- Average payment time
- Delivery reliability score
- Invoice approval rate
- Outstanding receivables

**For Platform:**
- Total transaction volume
- Platform fee revenue
- Active users (buyers/suppliers)
- Average invoice size
- Payment method distribution

## 🛠️ Configuration

### Constants

```clarity
min-invoice-amount: 100,000 microSTX (0.1 STX)
max-credit-limit: 100,000,000,000 microSTX (100,000 STX)
platform-fee-bps: 50 (0.5%)
early-payment-discount-bps: 200 (2%)
late-payment-penalty-bps: 100 (1%)
```

### Error Codes

| Code | Constant | Description |
|------|----------|-------------|
| u100 | err-owner-only | Action restricted to contract owner |
| u101 | err-not-found | Resource not found |
| u102 | err-already-exists | Resource already exists |
| u103 | err-unauthorized | Unauthorized action |
| u104 | err-insufficient-funds | Insufficient balance |
| u105 | err-invalid-input | Invalid input parameters |
| u106 | err-payment-failed | Payment transaction failed |
| u107 | err-not-active | Account is not active |
| u108 | err-payment-already-made | Invoice already paid |
| u109 | err-payment-not-due | Payment not yet due |
| u110 | err-below-minimum | Amount below minimum |
| u111 | err-exceeds-limit | Amount exceeds limit |
| u112 | err-invalid-status | Invalid invoice status |
| u113 | err-invoice-expired | Invoice has expired |
| u114 | err-already-approved | Invoice already approved |
| u115 | err-not-approved | Invoice not yet approved |

## 🧪 Testing

The contract includes comprehensive test coverage:

```bash
# Run all tests
npm test

# Run specific test suite
npm test -- buyer-registration

# Run with coverage
npm test -- --coverage
```

**Test Coverage**: 78+ tests covering:
- Registration workflows
- Invoice lifecycle
- Payment processing
- Early payment discounts
- Late payment penalties
- Payment scheduling
- Delivery management
- Admin functions
- Edge cases and error handling

## 🔮 Future Enhancements

### Planned Features
- **Multi-Currency Support**: Accept multiple stablecoins
- **Fractional Payments**: Split payments over time
- **Invoice Factoring**: Secondary market for invoices
- **Dispute Resolution**: Built-in arbitration mechanism
- **Dynamic Pricing**: AI-based credit limit adjustments
- **Insurance Integration**: Payment protection services
- **Cross-Chain Settlement**: Bridge to other blockchains
- **Mobile Notifications**: Real-time payment alerts

### Integration Opportunities
- ERP systems (SAP, Oracle, NetSuite)
- Accounting software (QuickBooks, Xero)
- Supply chain platforms (TradeShift, Ariba)
- Banking APIs for fiat on/off-ramps
- IoT devices for automated delivery tracking

## 🤝 Contributing

We welcome contributions! Areas for improvement:

- Enhanced analytics and reporting
- Multi-token payment support
- Advanced payment scheduling algorithms
- Machine learning for credit scoring
- Mobile SDK development
- API documentation
- Integration plugins

## 📄 Best Practices

### For Buyers
1. **Maintain Healthy Credit Utilization**: Keep usage below 70% of limit
2. **Pay Early When Possible**: Maximize discount savings
3. **Confirm Deliveries Promptly**: Build supplier trust
4. **Review Invoices Quickly**: Avoid payment delays
5. **Build Long-term Relationships**: Negotiate better terms

### For Suppliers
1. **Provide Detailed Invoices**: Include all relevant information
2. **Deliver On Time**: Build reliability scores
3. **Track Deliveries**: Upload proof of shipment
4. **Maintain Quality**: High quality scores = more business
5. **Respond to Queries**: Address buyer concerns promptly

### For Platform Operators
1. **Verify Users Thoroughly**: Prevent fraud
2. **Monitor Credit Risk**: Adjust limits proactively
3. **Track Platform Metrics**: Optimize fee structure
4. **Provide Support**: Help users resolve issues
5. **Update Documentation**: Keep guides current

## 🔗 Resources

- [Stacks Documentation](https://docs.stacks.co/)
- [Clarity Language Reference](https://docs.stacks.co/clarity/)
- [Stacks Explorer](https://explorer.stacks.co/)
- [Hiro Wallet](https://wallet.hiro.so/)
- [Supply Chain Finance Overview](https://www.investopedia.com/supply-chain-finance/)

## 📞 Support

- **Technical Issues**: Open an issue on GitHub
- **Business Inquiries**: Contact via email
- **Community**: Join Stacks Discord
- **Documentation**: Check `/docs` folder

## ⚠️ Disclaimer

This smart contract is provided as-is for supply chain financing automation. Users should:

- **Understand the Risks**: Blockchain transactions are irreversible
- **Review Code Thoroughly**: Audit before production deployment
- **Test on Testnet**: Validate workflows before mainnet
- **Secure Private Keys**: Use hardware wallets for large amounts
- **Comply with Regulations**: Ensure legal compliance in your jurisdiction
- **Monitor Credit Risk**: Don't over-extend credit lines
- **Verify Counterparties**: Only transact with trusted partners
- **Keep Records**: Maintain off-chain documentation
- **Plan for Disputes**: Have resolution procedures ready

## 📜 License

This project is licensed under the MIT License - see the LICENSE file for details.

---

**Built with ❤️ on Stacks Blockchain**

*Empowering supply chains with transparent, automated, and efficient payment solutions.*