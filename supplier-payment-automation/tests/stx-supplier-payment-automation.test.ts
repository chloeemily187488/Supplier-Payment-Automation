import { describe, expect, it, beforeEach } from "vitest";

describe("Supplier Payment Automation", () => {
  const deployer = "ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM";
  const buyer1 = "ST2CY5V39NHDPWSXMW9QDT3HC3GD6Q6XX4CFRK9AG";
  const buyer2 = "ST2JHG361ZXG51QTKY2NQCVBPPRRE2KZB1HR05NNC";
  const supplier1 = "ST2NEB84ASENDXKYGJPQW86YXQCEFEX2ZQPG87ND";
  const supplier2 = "ST2REHHS5J3CERCRBEPMGH7921Q6PYKAADT7JP2VB";
  const financier = "ST3AM1A56AK2C1XAFJ4115ZSV26EB49BVQ10MGCS0";

  describe("Buyer Registration", () => {
    it("should allow new buyer registration", () => {
      const response = simnet.callPublicFn(
        "supplier-payment",
        "register-buyer",
        ['u"Acme Manufacturing"', "u5000000000"],
        buyer1
      );
      expect(response.result).toBe("(ok true)");
    });

    it("should prevent duplicate buyer registration", () => {
      simnet.callPublicFn(
        "supplier-payment",
        "register-buyer",
        ['u"Acme Manufacturing"', "u5000000000"],
        buyer1
      );

      const response = simnet.callPublicFn(
        "supplier-payment",
        "register-buyer",
        ['u"Acme Manufacturing 2"', "u3000000000"],
        buyer1
      );
      expect(response.result).toBe("(err u102)"); // err-already-exists
    });

    it("should reject credit limit exceeding maximum", () => {
      const response = simnet.callPublicFn(
        "supplier-payment",
        "register-buyer",
        ['u"Big Corp"', "u200000000000"], // exceeds max
        buyer1
      );
      expect(response.result).toBe("(err u111)"); // err-exceeds-limit
    });

    it("should initialize buyer with correct defaults", () => {
      simnet.callPublicFn(
        "supplier-payment",
        "register-buyer",
        ['u"Test Company"', "u1000000000"],
        buyer1
      );

      const buyerData = simnet.callReadOnlyFn(
        "supplier-payment",
        "get-buyer",
        [`'${buyer1}`],
        deployer
      );

      expect(buyerData.result).toContain('company-name: u"Test Company"');
      expect(buyerData.result).toContain("credit-limit: u1000000000");
      expect(buyerData.result).toContain("credit-used: u0");
      expect(buyerData.result).toContain("verified: false");
      expect(buyerData.result).toContain("active: true");
      expect(buyerData.result).toContain("payment-rating: u50");
    });
  });

  describe("Supplier Registration", () => {
    it("should allow new supplier registration", () => {
      const response = simnet.callPublicFn(
        "supplier-payment",
        "register-supplier",
        ['u"Parts Unlimited"', 'u"Electronics"'],
        supplier1
      );
      expect(response.result).toBe("(ok true)");
    });

    it("should prevent duplicate supplier registration", () => {
      simnet.callPublicFn(
        "supplier-payment",
        "register-supplier",
        ['u"Parts Unlimited"', 'u"Electronics"'],
        supplier1
      );

      const response = simnet.callPublicFn(
        "supplier-payment",
        "register-supplier",
        ['u"Parts Unlimited 2"', 'u"Electronics"'],
        supplier1
      );
      expect(response.result).toBe("(err u102)"); // err-already-exists
    });

    it("should initialize supplier with correct defaults", () => {
      simnet.callPublicFn(
        "supplier-payment",
        "register-supplier",
        ['u"Tech Supplies"', 'u"Hardware"'],
        supplier1
      );

      const supplierData = simnet.callReadOnlyFn(
        "supplier-payment",
        "get-supplier",
        [`'${supplier1}`],
        deployer
      );

      expect(supplierData.result).toContain('company-name: u"Tech Supplies"');
      expect(supplierData.result).toContain('business-type: u"Hardware"');
      expect(supplierData.result).toContain("total-invoices: u0");
      expect(supplierData.result).toContain("verified: false");
      expect(supplierData.result).toContain("active: true");
      expect(supplierData.result).toContain("reliability-score: u50");
    });
  });

  describe("Invoice Creation", () => {
    beforeEach(() => {
      simnet.callPublicFn(
        "supplier-payment",
        "register-buyer",
        ['u"Buyer Corp"', "u5000000000"],
        buyer1
      );
      simnet.callPublicFn(
        "supplier-payment",
        "register-supplier",
        ['u"Supplier Inc"', 'u"Manufacturing"'],
        supplier1
      );
    });

    it("should allow supplier to create invoice", () => {
      const response = simnet.callPublicFn(
        "supplier-payment",
        "create-invoice",
        [
          `'${buyer1}`,
          "u1000000",
          '"INV-001"',
          'u"Electronic components shipment"',
          '"PO-2024-001"',
          "u144", // payment terms: 144 blocks (~1 day)
          '(list u"Resistors" u"Capacitors" u"ICs")',
          "u500",
          "u2000",
        ],
        supplier1
      );
      expect(response.result).toBe("(ok u1)");
    });

    it("should reject invoice from unregistered supplier", () => {
      const response = simnet.callPublicFn(
        "supplier-payment",
        "create-invoice",
        [
          `'${buyer1}`,
          "u1000000",
          '"INV-002"',
          'u"Test invoice"',
          '"PO-TEST"',
          "u144",
          '(list u"Items")',
          "u100",
          "u1000",
        ],
        "ST3PF13W7Z0RRM42A8VZRVFQ75SV1K26RXEP8YGKJ"
      );
      expect(response.result).toBe("(err u101)"); // err-not-found
    });

    it("should reject invoice below minimum amount", () => {
      const response = simnet.callPublicFn(
        "supplier-payment",
        "create-invoice",
        [
          `'${buyer1}`,
          "u50000", // below minimum
          '"INV-003"',
          'u"Small order"',
          '"PO-SMALL"',
          "u144",
          '(list u"Item")',
          "u10",
          "u5000",
        ],
        supplier1
      );
      expect(response.result).toBe("(err u110)"); // err-below-minimum
    });

    it("should reject invoice exceeding buyer credit limit", () => {
      const response = simnet.callPublicFn(
        "supplier-payment",
        "create-invoice",
        [
          `'${buyer1}`,
          "u10000000000", // exceeds credit limit
          '"INV-004"',
          'u"Large order"',
          '"PO-LARGE"',
          "u144",
          '(list u"Expensive items")',
          "u1000",
          "u10000000",
        ],
        supplier1
      );
      expect(response.result).toBe("(err u111)"); // err-exceeds-limit
    });

    it("should update supplier invoice count", () => {
      simnet.callPublicFn(
        "supplier-payment",
        "create-invoice",
        [
          `'${buyer1}`,
          "u1000000",
          '"INV-005"',
          'u"Order 1"',
          '"PO-001"',
          "u144",
          '(list u"Items")',
          "u100",
          "u10000",
        ],
        supplier1
      );

      const supplierData = simnet.callReadOnlyFn(
        "supplier-payment",
        "get-supplier",
        [`'${supplier1}`],
        deployer
      );

      expect(supplierData.result).toContain("total-invoices: u1");
    });

    it("should update buyer credit used", () => {
      simnet.callPublicFn(
        "supplier-payment",
        "create-invoice",
        [
          `'${buyer1}`,
          "u2000000",
          '"INV-006"',
          'u"Order 2"',
          '"PO-002"',
          "u144",
          '(list u"More items")',
          "u200",
          "u10000",
        ],
        supplier1
      );

      const buyerData = simnet.callReadOnlyFn(
        "supplier-payment",
        "get-buyer",
        [`'${buyer1}`],
        deployer
      );

      expect(buyerData.result).toContain("credit-used: u2000000");
    });

    it("should create invoice with pending status", () => {
      simnet.callPublicFn(
        "supplier-payment",
        "create-invoice",
        [
          `'${buyer1}`,
          "u1000000",
          '"INV-007"',
          'u"Test order"',
          '"PO-TEST"',
          "u144",
          '(list u"Test items")',
          "u50",
          "u20000",
        ],
        supplier1
      );

      const invoiceData = simnet.callReadOnlyFn(
        "supplier-payment",
        "get-invoice",
        ["u1"],
        deployer
      );

      expect(invoiceData.result).toContain('status: "pending"');
      expect(invoiceData.result).toContain("payment-date: none");
    });
  });

  describe("Invoice Approval", () => {
    beforeEach(() => {
      simnet.callPublicFn(
        "supplier-payment",
        "register-buyer",
        ['u"Buyer Corp"', "u5000000000"],
        buyer1
      );
      simnet.callPublicFn(
        "supplier-payment",
        "register-supplier",
        ['u"Supplier Inc"', 'u"Manufacturing"'],
        supplier1
      );
      simnet.callPublicFn(
        "supplier-payment",
        "create-invoice",
        [
          `'${buyer1}`,
          "u1000000",
          '"INV-101"',
          'u"Test invoice"',
          '"PO-101"',
          "u144",
          '(list u"Items")',
          "u100",
          "u10000",
        ],
        supplier1
      );
    });

    it("should allow buyer to approve invoice", () => {
      const response = simnet.callPublicFn(
        "supplier-payment",
        "approve-invoice",
        ["u1"],
        buyer1
      );
      expect(response.result).toBe("(ok true)");
    });

    it("should reject approval from non-buyer", () => {
      const response = simnet.callPublicFn(
        "supplier-payment",
        "approve-invoice",
        ["u1"],
        supplier1
      );
      expect(response.result).toBe("(err u103)"); // err-unauthorized
    });

    it("should update invoice status to approved", () => {
      simnet.callPublicFn("supplier-payment", "approve-invoice", ["u1"], buyer1);

      const invoiceData = simnet.callReadOnlyFn(
        "supplier-payment",
        "get-invoice",
        ["u1"],
        deployer
      );

      expect(invoiceData.result).toContain('status: "approved"');
    });

    it("should reject double approval", () => {
      simnet.callPublicFn("supplier-payment", "approve-invoice", ["u1"], buyer1);

      const response = simnet.callPublicFn(
        "supplier-payment",
        "approve-invoice",
        ["u1"],
        buyer1
      );
      expect(response.result).toBe("(err u114)"); // err-already-approved
    });
  });

  describe("Invoice Rejection", () => {
    beforeEach(() => {
      simnet.callPublicFn(
        "supplier-payment",
        "register-buyer",
        ['u"Buyer Corp"', "u5000000000"],
        buyer1
      );
      simnet.callPublicFn(
        "supplier-payment",
        "register-supplier",
        ['u"Supplier Inc"', 'u"Manufacturing"'],
        supplier1
      );
      simnet.callPublicFn(
        "supplier-payment",
        "create-invoice",
        [
          `'${buyer1}`,
          "u1000000",
          '"INV-201"',
          'u"Test invoice"',
          '"PO-201"',
          "u144",
          '(list u"Items")',
          "u100",
          "u10000",
        ],
        supplier1
      );
    });

    it("should allow buyer to reject invoice", () => {
      const response = simnet.callPublicFn(
        "supplier-payment",
        "reject-invoice",
        ["u1", 'u"Items not as described"'],
        buyer1
      );
      expect(response.result).toBe("(ok true)");
    });

    it("should update invoice status to rejected", () => {
      simnet.callPublicFn(
        "supplier-payment",
        "reject-invoice",
        ["u1", 'u"Wrong items"'],
        buyer1
      );

      const invoiceData = simnet.callReadOnlyFn(
        "supplier-payment",
        "get-invoice",
        ["u1"],
        deployer
      );

      expect(invoiceData.result).toContain('status: "rejected"');
    });

    it("should free up buyer credit on rejection", () => {
      simnet.callPublicFn(
        "supplier-payment",
        "reject-invoice",
        ["u1", 'u"Rejected"'],
        buyer1
      );

      const buyerData = simnet.callReadOnlyFn(
        "supplier-payment",
        "get-buyer",
        [`'${buyer1}`],
        deployer
      );

      expect(buyerData.result).toContain("credit-used: u0");
    });
  });

  describe("Invoice Payment", () => {
    beforeEach(() => {
      simnet.callPublicFn(
        "supplier-payment",
        "register-buyer",
        ['u"Buyer Corp"', "u5000000000"],
        buyer1
      );
      simnet.callPublicFn(
        "supplier-payment",
        "register-supplier",
        ['u"Supplier Inc"', 'u"Manufacturing"'],
        supplier1
      );
      simnet.callPublicFn(
        "supplier-payment",
        "create-invoice",
        [
          `'${buyer1}`,
          "u1000000",
          '"INV-301"',
          'u"Test invoice"',
          '"PO-301"',
          "u144",
          '(list u"Items")',
          "u100",
          "u10000",
        ],
        supplier1
      );
      simnet.callPublicFn("supplier-payment", "approve-invoice", ["u1"], buyer1);
    });

    it("should allow buyer to pay approved invoice", () => {
      const response = simnet.callPublicFn(
        "supplier-payment",
        "pay-invoice",
        ["u1"],
        buyer1
      );
      expect(response.result).toContain("(ok u");
    });

    it("should reject payment from non-buyer", () => {
      const response = simnet.callPublicFn(
        "supplier-payment",
        "pay-invoice",
        ["u1"],
        supplier1
      );
      expect(response.result).toBe("(err u103)"); // err-unauthorized
    });

    it("should reject payment of unapproved invoice", () => {
      simnet.callPublicFn(
        "supplier-payment",
        "create-invoice",
        [
          `'${buyer1}`,
          "u500000",
          '"INV-302"',
          'u"Unapproved"',
          '"PO-302"',
          "u144",
          '(list u"Items")',
          "u50",
          "u10000",
        ],
        supplier1
      );

      const response = simnet.callPublicFn(
        "supplier-payment",
        "pay-invoice",
        ["u2"],
        buyer1
      );
      expect(response.result).toBe("(err u115)"); // err-not-approved
    });

    it("should update invoice status to paid", () => {
      simnet.callPublicFn("supplier-payment", "pay-invoice", ["u1"], buyer1);

      const invoiceData = simnet.callReadOnlyFn(
        "supplier-payment",
        "get-invoice",
        ["u1"],
        deployer
      );

      expect(invoiceData.result).toContain('status: "paid"');
      expect(invoiceData.result).toContain("payment-date: (some u");
    });

    it("should update buyer total paid", () => {
      simnet.callPublicFn("supplier-payment", "pay-invoice", ["u1"], buyer1);

      const buyerData = simnet.callReadOnlyFn(
        "supplier-payment",
        "get-buyer",
        [`'${buyer1}`],
        deployer
      );

      expect(buyerData.result).toContain("total-paid:");
      expect(buyerData.result).not.toContain("total-paid: u0");
    });

    it("should free up buyer credit after payment", () => {
      simnet.callPublicFn("supplier-payment", "pay-invoice", ["u1"], buyer1);

      const buyerData = simnet.callReadOnlyFn(
        "supplier-payment",
        "get-buyer",
        [`'${buyer1}`],
        deployer
      );

      expect(buyerData.result).toContain("credit-used: u0");
    });
  });

  describe("Early Payment Discount", () => {
    beforeEach(() => {
      simnet.callPublicFn(
        "supplier-payment",
        "register-buyer",
        ['u"Buyer Corp"', "u5000000000"],
        buyer1
      );
      simnet.callPublicFn(
        "supplier-payment",
        "register-supplier",
        ['u"Supplier Inc"', 'u"Manufacturing"'],
        supplier1
      );
      simnet.callPublicFn(
        "supplier-payment",
        "create-invoice",
        [
          `'${buyer1}`,
          "u1000000",
          '"INV-401"',
          'u"Early payment test"',
          '"PO-401"',
          "u200", // 200 blocks payment term
          '(list u"Items")',
          "u100",
          "u10000",
        ],
        supplier1
      );
      simnet.callPublicFn("supplier-payment", "approve-invoice", ["u1"], buyer1);
    });

    it("should apply discount for early payment", () => {
      // Pay immediately (well before early deadline of 100 blocks)
      simnet.callPublicFn("supplier-payment", "pay-invoice", ["u1"], buyer1);

      const invoiceData = simnet.callReadOnlyFn(
        "supplier-payment",
        "get-invoice",
        ["u1"],
        deployer
      );

      expect(invoiceData.result).toContain("discount-applied: u20000");
    });

    it("should calculate correct final amount with discount", () => {
      const calculations = simnet.callReadOnlyFn(
        "supplier-payment",
        "calculate-invoice-amount",
        ["u1000000", "true", "false"],
        buyer1
      );

      expect(calculations.result).toContain("early-discount: u20000");
      expect(calculations.result).toContain("final-amount: u980000");
    });
  });

  describe("Late Payment Penalty", () => {
    beforeEach(() => {
      simnet.callPublicFn(
        "supplier-payment",
        "register-buyer",
        ['u"Buyer Corp"', "u5000000000"],
        buyer1
      );
      simnet.callPublicFn(
        "supplier-payment",
        "register-supplier",
        ['u"Supplier Inc"', 'u"Manufacturing"'],
        supplier1
      );
      simnet.callPublicFn(
        "supplier-payment",
        "create-invoice",
        [
          `'${buyer1}`,
          "u1000000",
          '"INV-501"',
          'u"Late payment test"',
          '"PO-501"',
          "u10", // Short payment term for testing
          '(list u"Items")',
          "u100",
          "u10000",
        ],
        supplier1
      );
      simnet.callPublicFn("supplier-payment", "approve-invoice", ["u1"], buyer1);
    });

    it("should apply penalty for late payment", () => {
      // Mine blocks to pass due date
      simnet.mineEmptyBlocks(15);

      simnet.callPublicFn("supplier-payment", "pay-invoice", ["u1"], buyer1);

      const invoiceData = simnet.callReadOnlyFn(
        "supplier-payment",
        "get-invoice",
        ["u1"],
        deployer
      );

      expect(invoiceData.result).toContain("penalty-applied: u10000");
    });

    it("should calculate correct final amount with penalty", () => {
      const calculations = simnet.callReadOnlyFn(
        "supplier-payment",
        "calculate-invoice-amount",
        ["u1000000", "false", "true"],
        buyer1
      );

      expect(calculations.result).toContain("late-penalty: u10000");
      expect(calculations.result).toContain("final-amount: u1010000");
    });
  });

  describe("Payment Scheduling", () => {
    beforeEach(() => {
      simnet.callPublicFn(
        "supplier-payment",
        "register-buyer",
        ['u"Buyer Corp"', "u5000000000"],
        buyer1
      );
      simnet.callPublicFn(
        "supplier-payment",
        "register-supplier",
        ['u"Supplier Inc"', 'u"Manufacturing"'],
        supplier1
      );
      simnet.callPublicFn(
        "supplier-payment",
        "create-invoice",
        [
          `'${buyer1}`,
          "u1000000",
          '"INV-601"',
          'u"Scheduled payment"',
          '"PO-601"',
          "u200",
          '(list u"Items")',
          "u100",
          "u10000",
        ],
        supplier1
      );
      simnet.callPublicFn("supplier-payment", "approve-invoice", ["u1"], buyer1);
    });

    it("should allow buyer to create payment schedule", () => {
      const response = simnet.callPublicFn(
        "supplier-payment",
        "create-payment-schedule",
        ["u1", "u150", "true"],
        buyer1
      );
      expect(response.result).toBe("(ok u1)");
    });

    it("should reject schedule creation from non-buyer", () => {
      const response = simnet.callPublicFn(
        "supplier-payment",
        "create-payment-schedule",
        ["u1", "u150", "true"],
        supplier1
      );
      expect(response.result).toBe("(err u103)"); // err-unauthorized
    });

    it("should reject schedule for unapproved invoice", () => {
      simnet.callPublicFn(
        "supplier-payment",
        "create-invoice",
        [
          `'${buyer1}`,
          "u500000",
          '"INV-602"',
          'u"Unapproved"',
          '"PO-602"',
          "u144",
          '(list u"Items")',
          "u50",
          "u10000",
        ],
        supplier1
      );

      const response = simnet.callPublicFn(
        "supplier-payment",
        "create-payment-schedule",
        ["u2", "u100", "true"],
        buyer1
      );
      expect(response.result).toBe("(err u115)"); // err-not-approved
    });

    it("should reject execution before scheduled date", () => {
      simnet.callPublicFn(
        "supplier-payment",
        "create-payment-schedule",
        ["u1", "u100", "false"],
        buyer1
      );

      const response = simnet.callPublicFn(
        "supplier-payment",
        "execute-scheduled-payment",
        ["u1"],
        buyer1
      );
      expect(response.result).toBe("(err u109)"); // err-payment-not-due
    });

    it("should allow execution after scheduled date", () => {
      simnet.callPublicFn(
        "supplier-payment",
        "create-payment-schedule",
        ["u1", "u10", "false"],
        buyer1
      );

      simnet.mineEmptyBlocks(15);

      const response = simnet.callPublicFn(
        "supplier-payment",
        "execute-scheduled-payment",
        ["u1"],
        buyer1
      );
      expect(response.result).toBe("(ok true)");
    });
  });

  describe("Delivery Management", () => {
    beforeEach(() => {
      simnet.callPublicFn(
        "supplier-payment",
        "register-buyer",
        ['u"Buyer Corp"', "u5000000000"],
        buyer1
      );
      simnet.callPublicFn(
        "supplier-payment",
        "register-supplier",
        ['u"Supplier Inc"', 'u"Manufacturing"'],
        supplier1
      );
      simnet.callPublicFn(
        "supplier-payment",
        "create-invoice",
        [
          `'${buyer1}`,
          "u1000000",
          '"INV-701"',
          'u"Delivery test"',
          '"PO-701"',
          "u144",
          '(list u"Items")',
          "u100",
          "u10000",
        ],
        supplier1
      );
      simnet.callPublicFn("supplier-payment", "approve-invoice", ["u1"], buyer1);
    });

    it("should allow supplier to record delivery", () => {
      const response = simnet.callPublicFn(
        "supplier-payment",
        "record-delivery",
        [
          "u1",
          '(list u"Item A" u"Item B" u"Item C")',
          "u100",
          '"tracking-abc123"',
        ],
        supplier1
      );
      expect(response.result).toBe("(ok u1)");
    });

    it("should reject delivery recording from non-supplier", () => {
      const response = simnet.callPublicFn(
        "supplier-payment",
        "record-delivery",
        ["u1", '(list u"Items")', "u100", '"track-123"'],
        buyer1
      );
      expect(response.result).toBe("(err u103)"); // err-unauthorized
    });

    it("should allow buyer to confirm delivery", () => {
      simnet.callPublicFn(
        "supplier-payment",
        "record-delivery",
        ["u1", '(list u"Items")', "u100", '"track-456"'],
        supplier1
      );

      const response = simnet.callPublicFn(
        "supplier-payment",
        "confirm-delivery",
        ["u1", "u95"],
        buyer1
      );
      expect(response.result).toBe("(ok true)");
    });

    it("should reject invalid quality score", () => {
      simnet.callPublicFn(
        "supplier-payment",
        "record-delivery",
        ["u1", '(list u"Items")', "u100", '"track-789"'],
        supplier1
      );

      const response = simnet.callPublicFn(
        "supplier-payment",
        "confirm-delivery",
        ["u1", "u150"],
        buyer1
      );
      expect(response.result).toBe("(err u105)"); // err-invalid-input
    });

    it("should update delivery confirmation status", () => {
      simnet.callPublicFn(
        "supplier-payment",
        "record-delivery",
        ["u1", '(list u"Items")', "u100", '"track-321"'],
        supplier1
      );

      simnet.callPublicFn(
        "supplier-payment",
        "confirm-delivery",
        ["u1", "u92"],
        buyer1
      );

      const deliveryData = simnet.callReadOnlyFn(
        "supplier-payment",
        "get-delivery",
        ["u1"],
        deployer
      );

      expect(deliveryData.result).toContain("confirmed: true");
      expect(deliveryData.result).toContain("quality-score: (some u92)");
    });
  });

  describe("Business Relationships", () => {
    beforeEach(() => {
      simnet.callPublicFn(
        "supplier-payment",
        "register-buyer",
        ['u"Buyer Corp"', "u5000000000"],
        buyer1
      );
      simnet.callPublicFn(
        "supplier-payment",
        "register-supplier",
        ['u"Supplier Inc"', 'u"Manufacturing"'],
        supplier1
      );
    });

    it("should allow buyer to establish relationship", () => {
      const response = simnet.callPublicFn(
        "supplier-payment",
        "establish-relationship",
        [`'${supplier1}`, "u144"],
        buyer1
      );
      expect(response.result).toBe("(ok true)");
    });

    it("should initialize relationship with correct defaults", () => {
      simnet.callPublicFn(
        "supplier-payment",
        "establish-relationship",
        [`'${supplier1}`, "u144"],
        buyer1
      );

      const relationship = simnet.callReadOnlyFn(
        "supplier-payment",
        "get-business-relationship",
        [`'${buyer1}`, `'${supplier1}`],
        deployer
      );

      expect(relationship.result).toContain("total-transactions: u0");
      expect(relationship.result).toContain("total-volume: u0");
      expect(relationship.result).toContain("active: true");
      expect(relationship.result).toContain("credit-terms: u144");
      expect(relationship.result).toContain("trust-score: u50");
    });

    it("should require both parties to be active", () => {
      simnet.callPublicFn(
        "supplier-payment",
        "toggle-supplier-status",
        [],
        supplier1
      );

      const response = simnet.callPublicFn(
        "supplier-payment",
        "establish-relationship",
        [`'${supplier1}`, "u144"],
        buyer1
      );
      expect(response.result).toBe("(err u107)"); // err-not-active
    });
  });

  describe("Financing Agreements", () => {
    beforeEach(() => {
      simnet.callPublicFn(
        "supplier-payment",
        "register-supplier",
        ['u"Supplier Inc"', 'u"Manufacturing"'],
        supplier1
      );
      // Verify supplier first
      simnet.callPublicFn(
        "supplier-payment",
        "verify-supplier",
        [`'${supplier1}`],
        deployer
      );
    });

    it("should allow financier to create agreement", () => {
      const response = simnet.callPublicFn(
        "supplier-payment",
        "create-financing-agreement",
        [`'${supplier1}`, "u10000000", "u500", "u1440"],
        financier
      );
      expect(response.result).toBe("(ok u1)");
    });

    it("should reject agreement for unverified supplier", () => {
      simnet.callPublicFn(
        "supplier-payment",
        "register-supplier",
        ['u"New Supplier"', 'u"Tech"'],
        supplier2
      );

      const response = simnet.callPublicFn(
        "supplier-payment",
        "create-financing-agreement",
        [`'${supplier2}`, "u5000000", "u300", "u1000"],
        financier
      );
      expect(response.result).toBe("(err u103)"); // err-unauthorized
    });

    it("should reject zero credit amount", () => {
      const response = simnet.callPublicFn(
        "supplier-payment",
        "create-financing-agreement",
        [`'${supplier1}`, "u0", "u500", "u1440"],
        financier
      );
      expect(response.result).toBe("(err u105)"); // err-invalid-input
    });

    it("should initialize agreement with correct data", () => {
      simnet.callPublicFn(
        "supplier-payment",
        "create-financing-agreement",
        [`'${supplier1}`, "u8000000", "u400", "u2000"],
        financier
      );

      const agreement = simnet.callReadOnlyFn(
        "supplier-payment",
        "get-financing-agreement",
        ["u1"],
        deployer
      );

      expect(agreement.result).toContain("credit-amount: u8000000");
      expect(agreement.result).toContain("interest-rate-bps: u400");
      expect(agreement.result).toContain("term-blocks: u2000");
      expect(agreement.result).toContain("amount-used: u0");
      expect(agreement.result).toContain("amount-repaid: u0");
      expect(agreement.result).toContain("active: true");
    });
  });

  describe("Admin Functions", () => {
    beforeEach(() => {
      simnet.callPublicFn(
        "supplier-payment",
        "register-buyer",
        ['u"Buyer Corp"', "u1000000000"],
        buyer1
      );
      simnet.callPublicFn(
        "supplier-payment",
        "register-supplier",
        ['u"Supplier Inc"', 'u"Manufacturing"'],
        supplier1
      );
    });

    it("should allow owner to verify buyer", () => {
      const response = simnet.callPublicFn(
        "supplier-payment",
        "verify-buyer",
        [`'${buyer1}`],
        deployer
      );
      expect(response.result).toBe("(ok true)");
    });

    it("should reject verification from non-owner", () => {
      const response = simnet.callPublicFn(
        "supplier-payment",
        "verify-buyer",
        [`'${buyer1}`],
        buyer2
      );
      expect(response.result).toBe("(err u100)"); // err-owner-only
    });

    it("should allow owner to verify supplier", () => {
      const response = simnet.callPublicFn(
        "supplier-payment",
        "verify-supplier",
        [`'${supplier1}`],
        deployer
      );
      expect(response.result).toBe("(ok true)");
    });

    it("should allow owner to update credit limit", () => {
      const response = simnet.callPublicFn(
        "supplier-payment",
        "update-credit-limit",
        [`'${buyer1}`, "u3000000000"],
        deployer
      );
      expect(response.result).toBe("(ok true)");
    });

    it("should reject credit limit exceeding maximum", () => {
      const response = simnet.callPublicFn(
        "supplier-payment",
        "update-credit-limit",
        [`'${buyer1}`, "u200000000000"],
        deployer
      );
      expect(response.result).toBe("(err u111)"); // err-exceeds-limit
    });

    it("should update buyer credit limit correctly", () => {
      simnet.callPublicFn(
        "supplier-payment",
        "update-credit-limit",
        [`'${buyer1}`, "u2500000000"],
        deployer
      );

      const buyerData = simnet.callReadOnlyFn(
        "supplier-payment",
        "get-buyer",
        [`'${buyer1}`],
        deployer
      );

      expect(buyerData.result).toContain("credit-limit: u2500000000");
    });

    it("should allow owner to update platform fee", () => {
      const response = simnet.callPublicFn(
        "supplier-payment",
        "update-platform-fee",
        ["u100"],
        deployer
      );
      expect(response.result).toBe("(ok true)");
    });

    it("should reject platform fee above 5%", () => {
      const response = simnet.callPublicFn(
        "supplier-payment",
        "update-platform-fee",
        ["u600"],
        deployer
      );
      expect(response.result).toBe("(err u105)"); // err-invalid-input
    });
  });

  describe("Status Toggle Functions", () => {
    beforeEach(() => {
      simnet.callPublicFn(
        "supplier-payment",
        "register-buyer",
        ['u"Buyer Corp"', "u1000000000"],
        buyer1
      );
      simnet.callPublicFn(
        "supplier-payment",
        "register-supplier",
        ['u"Supplier Inc"', 'u"Manufacturing"'],
        supplier1
      );
    });

    it("should allow buyer to toggle their status", () => {
      const response = simnet.callPublicFn(
        "supplier-payment",
        "toggle-buyer-status",
        [],
        buyer1
      );
      expect(response.result).toBe("(ok true)");
    });

    it("should update buyer active status to false", () => {
      simnet.callPublicFn("supplier-payment", "toggle-buyer-status", [], buyer1);

      const buyerData = simnet.callReadOnlyFn(
        "supplier-payment",
        "get-buyer",
        [`'${buyer1}`],
        deployer
      );

      expect(buyerData.result).toContain("active: false");
    });

    it("should toggle buyer status back to true", () => {
      simnet.callPublicFn("supplier-payment", "toggle-buyer-status", [], buyer1);
      simnet.callPublicFn("supplier-payment", "toggle-buyer-status", [], buyer1);

      const buyerData = simnet.callReadOnlyFn(
        "supplier-payment",
        "get-buyer",
        [`'${buyer1}`],
        deployer
      );

      expect(buyerData.result).toContain("active: true");
    });

    it("should allow supplier to toggle their status", () => {
      const response = simnet.callPublicFn(
        "supplier-payment",
        "toggle-supplier-status",
        [],
        supplier1
      );
      expect(response.result).toBe("(ok true)");
    });

    it("should update supplier active status", () => {
      simnet.callPublicFn(
        "supplier-payment",
        "toggle-supplier-status",
        [],
        supplier1
      );

      const supplierData = simnet.callReadOnlyFn(
        "supplier-payment",
        "get-supplier",
        [`'${supplier1}`],
        deployer
      );

      expect(supplierData.result).toContain("active: false");
    });

    it("should prevent inactive supplier from creating invoices", () => {
      simnet.callPublicFn(
        "supplier-payment",
        "toggle-supplier-status",
        [],
        supplier1
      );

      simnet.callPublicFn(
        "supplier-payment",
        "register-buyer",
        ['u"Another Buyer"', "u2000000000"],
        buyer2
      );

      const response = simnet.callPublicFn(
        "supplier-payment",
        "create-invoice",
        [
          `'${buyer2}`,
          "u1000000",
          '"INV-999"',
          'u"Test"',
          '"PO-999"',
          "u144",
          '(list u"Items")',
          "u100",
          "u10000",
        ],
        supplier1
      );
      expect(response.result).toBe("(err u107)"); // err-not-active
    });
  });

  describe("Read-Only Functions", () => {
    beforeEach(() => {
      simnet.callPublicFn(
        "supplier-payment",
        "register-buyer",
        ['u"Buyer Corp"', "u5000000000"],
        buyer1
      );
    });

    it("should return platform fee in basis points", () => {
      const response = simnet.callReadOnlyFn(
        "supplier-payment",
        "get-platform-fee-bps",
        [],
        buyer1
      );
      expect(response.result).toBe("(ok u50)");
    });

    it("should calculate available credit correctly", () => {
      const response = simnet.callReadOnlyFn(
        "supplier-payment",
        "get-available-credit",
        [`'${buyer1}`],
        buyer1
      );
      expect(response.result).toBe("(ok u5000000000)");
    });

    it("should update available credit after invoice creation", () => {
      simnet.callPublicFn(
        "supplier-payment",
        "register-supplier",
        ['u"Supplier Inc"', 'u"Manufacturing"'],
        supplier1
      );

      simnet.callPublicFn(
        "supplier-payment",
        "create-invoice",
        [
          `'${buyer1}`,
          "u1500000",
          '"INV-CREDIT"',
          'u"Test"',
          '"PO-CREDIT"',
          "u144",
          '(list u"Items")',
          "u100",
          "u15000",
        ],
        supplier1
      );

      const response = simnet.callReadOnlyFn(
        "supplier-payment",
        "get-available-credit",
        [`'${buyer1}`],
        buyer1
      );
      expect(response.result).toBe("(ok u4998500000)");
    });

    it("should check if payment is due", () => {
      simnet.callPublicFn(
        "supplier-payment",
        "register-supplier",
        ['u"Supplier Inc"', 'u"Manufacturing"'],
        supplier1
      );

      simnet.callPublicFn(
        "supplier-payment",
        "create-invoice",
        [
          `'${buyer1}`,
          "u1000000",
          '"INV-DUE"',
          'u"Test"',
          '"PO-DUE"',
          "u10",
          '(list u"Items")',
          "u100",
          "u10000",
        ],
        supplier1
      );

      const response = simnet.callReadOnlyFn(
        "supplier-payment",
        "check-payment-due",
        ["u1"],
        buyer1
      );
      expect(response.result).toBe("(ok false)");
    });

    it("should return none for non-existent buyer", () => {
      const response = simnet.callReadOnlyFn(
        "supplier-payment",
        "get-buyer",
        ["'ST3PF13W7Z0RRM42A8VZRVFQ75SV1K26RXEP8YGKJ"],
        deployer
      );
      expect(response.result).toBe("none");
    });

    it("should return none for non-existent supplier", () => {
      const response = simnet.callReadOnlyFn(
        "supplier-payment",
        "get-supplier",
        ["'ST3PF13W7Z0RRM42A8VZRVFQ75SV1K26RXEP8YGKJ"],
        deployer
      );
      expect(response.result).toBe("none");
    });

    it("should return none for non-existent invoice", () => {
      const response = simnet.callReadOnlyFn(
        "supplier-payment",
        "get-invoice",
        ["u999"],
        deployer
      );
      expect(response.result).toBe("none");
    });
  });

  describe("Invoice Calculations", () => {
    it("should calculate normal payment amounts", () => {
      const response = simnet.callReadOnlyFn(
        "supplier-payment",
        "calculate-invoice-amount",
        ["u1000000", "false", "false"],
        buyer1
      );

      expect(response.result).toContain("base-amount: u1000000");
      expect(response.result).toContain("early-discount: u0");
      expect(response.result).toContain("late-penalty: u0");
      expect(response.result).toContain("platform-fee: u500");
      expect(response.result).toContain("final-amount: u1000000");
    });

    it("should calculate early payment discount", () => {
      const response = simnet.callReadOnlyFn(
        "supplier-payment",
        "calculate-invoice-amount",
        ["u1000000", "true", "false"],
        buyer1
      );

      expect(response.result).toContain("early-discount: u20000");
      expect(response.result).toContain("final-amount: u980000");
    });

    it("should calculate late payment penalty", () => {
      const response = simnet.callReadOnlyFn(
        "supplier-payment",
        "calculate-invoice-amount",
        ["u1000000", "false", "true"],
        buyer1
      );

      expect(response.result).toContain("late-penalty: u10000");
      expect(response.result).toContain("final-amount: u1010000");
    });

    it("should calculate platform fee correctly", () => {
      const response = simnet.callReadOnlyFn(
        "supplier-payment",
        "calculate-invoice-amount",
        ["u5000000", "false", "false"],
        buyer1
      );

      expect(response.result).toContain("platform-fee: u2500");
    });
  });

  describe("Multi-Invoice Workflow", () => {
    beforeEach(() => {
      simnet.callPublicFn(
        "supplier-payment",
        "register-buyer",
        ['u"Buyer Corp"', "u10000000000"],
        buyer1
      );
      simnet.callPublicFn(
        "supplier-payment",
        "register-supplier",
        ['u"Supplier Inc"', 'u"Manufacturing"'],
        supplier1
      );
    });

    it("should handle multiple invoices from same supplier", () => {
      for (let i = 1; i <= 3; i++) {
        const response = simnet.callPublicFn(
          "supplier-payment",
          "create-invoice",
          [
            `'${buyer1}`,
            "u1000000",
            `"INV-MULTI-${i}"`,
            'u"Multi invoice test"',
            `"PO-MULTI-${i}"`,
            "u144",
            '(list u"Items")',
            "u100",
            "u10000",
          ],
          supplier1
        );
        expect(response.result).toBe(`(ok u${i})`);
      }

      const supplierData = simnet.callReadOnlyFn(
        "supplier-payment",
        "get-supplier",
        [`'${supplier1}`],
        deployer
      );

      expect(supplierData.result).toContain("total-invoices: u3");
    });

    it("should track credit usage across multiple invoices", () => {
      simnet.callPublicFn(
        "supplier-payment",
        "create-invoice",
        [
          `'${buyer1}`,
          "u2000000",
          '"INV-A"',
          'u"Invoice A"',
          '"PO-A"',
          "u144",
          '(list u"Items")',
          "u100",
          "u20000",
        ],
        supplier1
      );

      simnet.callPublicFn(
        "supplier-payment",
        "create-invoice",
        [
          `'${buyer1}`,
          "u3000000",
          '"INV-B"',
          'u"Invoice B"',
          '"PO-B"',
          "u144",
          '(list u"Items")',
          "u150",
          "u20000",
        ],
        supplier1
      );

      const buyerData = simnet.callReadOnlyFn(
        "supplier-payment",
        "get-buyer",
        [`'${buyer1}`],
        deployer
      );

      expect(buyerData.result).toContain("credit-used: u5000000");
    });

    it("should process payments for multiple invoices", () => {
      simnet.callPublicFn(
        "supplier-payment",
        "create-invoice",
        [
          `'${buyer1}`,
          "u1000000",
          '"INV-PAY-1"',
          'u"Payment 1"',
          '"PO-PAY-1"',
          "u144",
          '(list u"Items")',
          "u100",
          "u10000",
        ],
        supplier1
      );

      simnet.callPublicFn(
        "supplier-payment",
        "create-invoice",
        [
          `'${buyer1}`,
          "u1500000",
          '"INV-PAY-2"',
          'u"Payment 2"',
          '"PO-PAY-2"',
          "u144",
          '(list u"Items")',
          "u150",
          "u10000",
        ],
        supplier1
      );

      simnet.callPublicFn("supplier-payment", "approve-invoice", ["u1"], buyer1);
      simnet.callPublicFn("supplier-payment", "approve-invoice", ["u2"], buyer1);

      const response1 = simnet.callPublicFn(
        "supplier-payment",
        "pay-invoice",
        ["u1"],
        buyer1
      );
      const response2 = simnet.callPublicFn(
        "supplier-payment",
        "pay-invoice",
        ["u2"],
        buyer1
      );

      expect(response1.result).toContain("(ok u");
      expect(response2.result).toContain("(ok u");
    });
  });

  describe("Edge Cases", () => {
    beforeEach(() => {
      simnet.callPublicFn(
        "supplier-payment",
        "register-buyer",
        ['u"Buyer Corp"', "u5000000000"],
        buyer1
      );
      simnet.callPublicFn(
        "supplier-payment",
        "register-supplier",
        ['u"Supplier Inc"', 'u"Manufacturing"'],
        supplier1
      );
    });

    it("should handle invoice at exact credit limit", () => {
      const response = simnet.callPublicFn(
        "supplier-payment",
        "create-invoice",
        [
          `'${buyer1}`,
          "u5000000000",
          '"INV-MAX"',
          'u"Max credit"',
          '"PO-MAX"',
          "u144",
          '(list u"Items")',
          "u1000",
          "u5000000",
        ],
        supplier1
      );
      expect(response.result).toBe("(ok u1)");
    });

    it("should reject invoice exceeding credit by 1", () => {
      const response = simnet.callPublicFn(
        "supplier-payment",
        "create-invoice",
        [
          `'${buyer1}`,
          "u5000000001",
          '"INV-OVER"',
          'u"Over credit"',
          '"PO-OVER"',
          "u144",
          '(list u"Items")',
          "u1000",
          "u5000001",
        ],
        supplier1
      );
      expect(response.result).toBe("(err u111)"); // err-exceeds-limit
    });

    it("should handle minimum invoice amount", () => {
      const response = simnet.callPublicFn(
        "supplier-payment",
        "create-invoice",
        [
          `'${buyer1}`,
          "u100000", // exactly minimum
          '"INV-MIN"',
          'u"Minimum"',
          '"PO-MIN"',
          "u144",
          '(list u"Items")',
          "u10",
          "u10000",
        ],
        supplier1
      );
      expect(response.result).toBe("(ok u1)");
    });

    it("should reject invoice below minimum by 1", () => {
      const response = simnet.callPublicFn(
        "supplier-payment",
        "create-invoice",
        [
          `'${buyer1}`,
          "u99999", // below minimum
          '"INV-BELOW"',
          'u"Below min"',
          '"PO-BELOW"',
          "u144",
          '(list u"Items")',
          "u10",
          "u9999",
        ],
        supplier1
      );
      expect(response.result).toBe("(err u110)"); // err-below-minimum
    });

    it("should handle zero payment terms rejection", () => {
      const response = simnet.callPublicFn(
        "supplier-payment",
        "create-invoice",
        [
          `'${buyer1}`,
          "u1000000",
          '"INV-ZERO"',
          'u"Zero terms"',
          '"PO-ZERO"',
          "u0", // zero payment terms
          '(list u"Items")',
          "u100",
          "u10000",
        ],
        supplier1
      );
      expect(response.result).toBe("(err u105)"); // err-invalid-input
    });

    it("should prevent double payment of same invoice", () => {
      simnet.callPublicFn(
        "supplier-payment",
        "create-invoice",
        [
          `'${buyer1}`,
          "u1000000",
          '"INV-DOUBLE"',
          'u"Double pay test"',
          '"PO-DOUBLE"',
          "u144",
          '(list u"Items")',
          "u100",
          "u10000",
        ],
        supplier1
      );

      simnet.callPublicFn("supplier-payment", "approve-invoice", ["u1"], buyer1);
      simnet.callPublicFn("supplier-payment", "pay-invoice", ["u1"], buyer1);

      const response = simnet.callPublicFn(
        "supplier-payment",
        "pay-invoice",
        ["u1"],
        buyer1
      );
      expect(response.result).toBe("(err u112)"); // err-invalid-status (already paid)
    });
  });

  describe("Payment History Tracking", () => {
    beforeEach(() => {
      simnet.callPublicFn(
        "supplier-payment",
        "register-buyer",
        ['u"Buyer Corp"', "u10000000000"],
        buyer1
      );
      simnet.callPublicFn(
        "supplier-payment",
        "register-supplier",
        ['u"Supplier Inc"', 'u"Manufacturing"'],
        supplier1
      );
      simnet.callPublicFn(
        "supplier-payment",
        "create-invoice",
        [
          `'${buyer1}`,
          "u1000000",
          '"INV-HIST"',
          'u"History test"',
          '"PO-HIST"',
          "u144",
          '(list u"Items")',
          "u100",
          "u10000",
        ],
        supplier1
      );
      simnet.callPublicFn("supplier-payment", "approve-invoice", ["u1"], buyer1);
      simnet.callPublicFn("supplier-payment", "pay-invoice", ["u1"], buyer1);
    });

    it("should record payment in history", () => {
      const paymentHistory = simnet.callReadOnlyFn(
        "supplier-payment",
        "get-payment-history",
        ["u1"],
        deployer
      );

      expect(paymentHistory.result).toContain("invoice-id: u1");
      expect(paymentHistory.result).toContain(`buyer: '${buyer1}`);
      expect(paymentHistory.result).toContain(`supplier: '${supplier1}`);
    });

    it("should track payment method in history", () => {
      const paymentHistory = simnet.callReadOnlyFn(
        "supplier-payment",
        "get-payment-history",
        ["u1"],
        deployer
      );

      expect(paymentHistory.result).toContain('payment-method:');
    });
  });
});