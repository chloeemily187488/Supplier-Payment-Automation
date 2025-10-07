;; Supplier Payment Automation - Just-in-Time Inventory Financing
;; Automated payment system for supply chain financing with real-time inventory tracking

;; Constants
(define-constant contract-owner tx-sender)
(define-constant err-owner-only (err u100))
(define-constant err-not-found (err u101))
(define-constant err-already-exists (err u102))
(define-constant err-unauthorized (err u103))
(define-constant err-insufficient-funds (err u104))
(define-constant err-invalid-input (err u105))
(define-constant err-payment-failed (err u106))
(define-constant err-not-active (err u107))
(define-constant err-payment-already-made (err u108))
(define-constant err-payment-not-due (err u109))
(define-constant err-below-minimum (err u110))
(define-constant err-exceeds-limit (err u111))
(define-constant err-invalid-status (err u112))
(define-constant err-invoice-expired (err u113))
(define-constant err-already-approved (err u114))
(define-constant err-not-approved (err u115))

;; Data Variables
(define-data-var platform-fee-bps uint u50) ;; 0.5% in basis points (50/10000)
(define-data-var early-payment-discount-bps uint u200) ;; 2% early payment discount
(define-data-var late-payment-penalty-bps uint u100) ;; 1% late payment penalty
(define-data-var min-invoice-amount uint u100000) ;; Minimum 0.1 STX
(define-data-var max-credit-limit uint u100000000000) ;; Maximum 100,000 STX

;; Data Maps

;; Store buyer (retailer/manufacturer) information
(define-map buyers
    { buyer: principal }
    {
        company-name: (string-utf8 100),
        credit-limit: uint,
        credit-used: uint,
        total-invoices: uint,
        total-paid: uint,
        payment-rating: uint, ;; 0-100, based on payment history
        verified: bool,
        active: bool,
        registration-block: uint
    }
)

;; Store supplier information
(define-map suppliers
    { supplier: principal }
    {
        company-name: (string-utf8 100),
        business-type: (string-utf8 50),
        total-invoices: uint,
        total-received: uint,
        average-delivery-time: uint, ;; in blocks
        reliability-score: uint, ;; 0-100
        verified: bool,
        active: bool,
        registration-block: uint
    }
)

;; Store invoice details
(define-map invoices
    { invoice-id: uint }
    {
        supplier: principal,
        buyer: principal,
        amount: uint,
        invoice-number: (string-ascii 50),
        description: (string-utf8 200),
        purchase-order-ref: (string-ascii 50),
        issue-date: uint, ;; block height
        due-date: uint, ;; block height
        payment-date: (optional uint),
        status: (string-ascii 20), ;; "pending", "approved", "paid", "rejected", "expired"
        payment-terms: uint, ;; payment term in blocks
        early-payment-deadline: uint, ;; deadline for early payment discount
        inventory-items: (list 10 (string-utf8 100)),
        quantity: uint,
        unit-price: uint,
        discount-applied: uint,
        penalty-applied: uint,
        final-amount: uint
    }
)

;; Track payment schedules
(define-map payment-schedules
    { schedule-id: uint }
    {
        invoice-id: uint,
        buyer: principal,
        supplier: principal,
        scheduled-date: uint,
        amount: uint,
        auto-pay: bool,
        executed: bool,
        execution-date: (optional uint)
    }
)

;; Store financing agreements
(define-map financing-agreements
    { agreement-id: uint }
    {
        supplier: principal,
        financier: principal,
        credit-amount: uint,
        interest-rate-bps: uint, ;; basis points
        term-blocks: uint,
        start-block: uint,
        end-block: uint,
        amount-used: uint,
        amount-repaid: uint,
        active: bool
    }
)

;; Track inventory deliveries
(define-map deliveries
    { delivery-id: uint }
    {
        invoice-id: uint,
        supplier: principal,
        buyer: principal,
        delivery-date: uint,
        received-date: (optional uint),
        items-delivered: (list 10 (string-utf8 100)),
        quantity-delivered: uint,
        quality-score: (optional uint), ;; 0-100
        confirmed: bool,
        tracking-hash: (string-ascii 64)
    }
)

;; Payment history for analytics
(define-map payment-history
    { payment-id: uint }
    {
        invoice-id: uint,
        buyer: principal,
        supplier: principal,
        amount: uint,
        payment-block: uint,
        payment-method: (string-ascii 20), ;; "auto", "manual", "early"
        discount: uint,
        penalty: uint
    }
)

;; Buyer-Supplier relationships
(define-map business-relationships
    { buyer: principal, supplier: principal }
    {
        established-block: uint,
        total-transactions: uint,
        total-volume: uint,
        average-payment-delay: uint, ;; blocks
        active: bool,
        credit-terms: uint, ;; custom payment terms in blocks
        trust-score: uint ;; 0-100
    }
)

;; Counter variables
(define-data-var next-invoice-id uint u1)
(define-data-var next-schedule-id uint u1)
(define-data-var next-agreement-id uint u1)
(define-data-var next-delivery-id uint u1)
(define-data-var next-payment-id uint u1)

;; Read-only functions

(define-read-only (get-buyer (buyer principal))
    (map-get? buyers { buyer: buyer })
)

(define-read-only (get-supplier (supplier principal))
    (map-get? suppliers { supplier: supplier })
)

(define-read-only (get-invoice (invoice-id uint))
    (map-get? invoices { invoice-id: invoice-id })
)

(define-read-only (get-payment-schedule (schedule-id uint))
    (map-get? payment-schedules { schedule-id: schedule-id })
)

(define-read-only (get-financing-agreement (agreement-id uint))
    (map-get? financing-agreements { agreement-id: agreement-id })
)

(define-read-only (get-delivery (delivery-id uint))
    (map-get? deliveries { delivery-id: delivery-id })
)

(define-read-only (get-payment-history (payment-id uint))
    (map-get? payment-history { payment-id: payment-id })
)

(define-read-only (get-business-relationship (buyer principal) (supplier principal))
    (map-get? business-relationships { buyer: buyer, supplier: supplier })
)

(define-read-only (get-platform-fee-bps)
    (ok (var-get platform-fee-bps))
)

(define-read-only (get-available-credit (buyer principal))
    (match (get-buyer buyer)
        buyer-data (ok (- (get credit-limit buyer-data) (get credit-used buyer-data)))
        (err u101)
    )
)

(define-read-only (calculate-invoice-amount 
    (base-amount uint) 
    (is-early bool) 
    (is-late bool)
)
    (let (
        (early-discount (if is-early 
            (/ (* base-amount (var-get early-payment-discount-bps)) u10000)
            u0
        ))
        (late-penalty (if is-late
            (/ (* base-amount (var-get late-payment-penalty-bps)) u10000)
            u0
        ))
        (platform-fee (/ (* base-amount (var-get platform-fee-bps)) u10000))
    )
        (ok {
            base-amount: base-amount,
            early-discount: early-discount,
            late-penalty: late-penalty,
            platform-fee: platform-fee,
            final-amount: (+ (- base-amount early-discount) late-penalty)
        })
    )
)

(define-read-only (check-payment-due (invoice-id uint))
    (match (get-invoice invoice-id)
        invoice-data (ok (>= stacks-block-height (get due-date invoice-data)))
        (err u101)
    )
)

;; Public functions

;; Register as a buyer
(define-public (register-buyer (company-name (string-utf8 100)) (requested-credit uint))
    (let (
        (existing-buyer (map-get? buyers { buyer: tx-sender }))
    )
        (asserts! (is-none existing-buyer) err-already-exists)
        (asserts! (<= requested-credit (var-get max-credit-limit)) err-exceeds-limit)
        
        (map-set buyers
            { buyer: tx-sender }
            {
                company-name: company-name,
                credit-limit: requested-credit,
                credit-used: u0,
                total-invoices: u0,
                total-paid: u0,
                payment-rating: u50, ;; Start neutral
                verified: false,
                active: true,
                registration-block: stacks-block-height
            }
        )
        (ok true)
    )
)

;; Register as a supplier
(define-public (register-supplier 
    (company-name (string-utf8 100)) 
    (business-type (string-utf8 50))
)
    (let (
        (existing-supplier (map-get? suppliers { supplier: tx-sender }))
    )
        (asserts! (is-none existing-supplier) err-already-exists)
        
        (map-set suppliers
            { supplier: tx-sender }
            {
                company-name: company-name,
                business-type: business-type,
                total-invoices: u0,
                total-received: u0,
                average-delivery-time: u0,
                reliability-score: u50, ;; Start neutral
                verified: false,
                active: true,
                registration-block: stacks-block-height
            }
        )
        (ok true)
    )
)

;; Create an invoice
(define-public (create-invoice
    (buyer principal)
    (amount uint)
    (invoice-number (string-ascii 50))
    (description (string-utf8 200))
    (purchase-order-ref (string-ascii 50))
    (payment-terms uint) ;; blocks until due
    (inventory-items (list 10 (string-utf8 100)))
    (quantity uint)
    (unit-price uint)
)
    (let (
        (invoice-id (var-get next-invoice-id))
        (supplier-data (unwrap! (get-supplier tx-sender) err-not-found))
        (buyer-data (unwrap! (get-buyer buyer) err-not-found))
        (due-date (+ stacks-block-height payment-terms))
        (early-deadline (+ stacks-block-height (/ payment-terms u2)))
    )
        (asserts! (get active supplier-data) err-not-active)
        (asserts! (get active buyer-data) err-not-active)
        (asserts! (>= amount (var-get min-invoice-amount)) err-below-minimum)
        (asserts! (> payment-terms u0) err-invalid-input)
        
        ;; Check buyer credit limit
        (asserts! 
            (<= (+ (get credit-used buyer-data) amount) (get credit-limit buyer-data))
            err-exceeds-limit
        )
        
        (map-set invoices
            { invoice-id: invoice-id }
            {
                supplier: tx-sender,
                buyer: buyer,
                amount: amount,
                invoice-number: invoice-number,
                description: description,
                purchase-order-ref: purchase-order-ref,
                issue-date: stacks-block-height,
                due-date: due-date,
                payment-date: none,
                status: "pending",
                payment-terms: payment-terms,
                early-payment-deadline: early-deadline,
                inventory-items: inventory-items,
                quantity: quantity,
                unit-price: unit-price,
                discount-applied: u0,
                penalty-applied: u0,
                final-amount: amount
            }
        )
        
        ;; Update supplier stats
        (map-set suppliers
            { supplier: tx-sender }
            (merge supplier-data {
                total-invoices: (+ (get total-invoices supplier-data) u1)
            })
        )
        
        ;; Update buyer stats
        (map-set buyers
            { buyer: buyer }
            (merge buyer-data {
                total-invoices: (+ (get total-invoices buyer-data) u1),
                credit-used: (+ (get credit-used buyer-data) amount)
            })
        )
        
        (var-set next-invoice-id (+ invoice-id u1))
        (ok invoice-id)
    )
)

;; Approve invoice (buyer confirms)
(define-public (approve-invoice (invoice-id uint))
    (let (
        (invoice-data (unwrap! (get-invoice invoice-id) err-not-found))
    )
        (asserts! (is-eq tx-sender (get buyer invoice-data)) err-unauthorized)
        (asserts! (is-eq (get status invoice-data) "pending") err-already-approved)
        
        (map-set invoices
            { invoice-id: invoice-id }
            (merge invoice-data { status: "approved" })
        )
        (ok true)
    )
)

;; Reject invoice
(define-public (reject-invoice (invoice-id uint) (reason (string-utf8 200)))
    (let (
        (invoice-data (unwrap! (get-invoice invoice-id) err-not-found))
        (buyer-data (unwrap! (get-buyer (get buyer invoice-data)) err-not-found))
    )
        (asserts! (is-eq tx-sender (get buyer invoice-data)) err-unauthorized)
        (asserts! (is-eq (get status invoice-data) "pending") err-invalid-status)
        
        (map-set invoices
            { invoice-id: invoice-id }
            (merge invoice-data { status: "rejected" })
        )
        
        ;; Free up buyer credit
        (map-set buyers
            { buyer: (get buyer invoice-data) }
            (merge buyer-data {
                credit-used: (- (get credit-used buyer-data) (get amount invoice-data))
            })
        )
        
        (ok true)
    )
)

;; Pay invoice
(define-public (pay-invoice (invoice-id uint))
    (let (
        (invoice-data (unwrap! (get-invoice invoice-id) err-not-found))
        (buyer-data (unwrap! (get-buyer (get buyer invoice-data)) err-not-found))
        (supplier-data (unwrap! (get-supplier (get supplier invoice-data)) err-not-found))
        (payment-id (var-get next-payment-id))
        (is-early (< stacks-block-height (get early-payment-deadline invoice-data)))
        (is-late (> stacks-block-height (get due-date invoice-data)))
        (base-amount (get amount invoice-data))
        (early-discount (if is-early 
            (/ (* base-amount (var-get early-payment-discount-bps)) u10000)
            u0
        ))
        (late-penalty (if is-late
            (/ (* base-amount (var-get late-payment-penalty-bps)) u10000)
            u0
        ))
        (final-amount (+ (- base-amount early-discount) late-penalty))
        (platform-fee (/ (* final-amount (var-get platform-fee-bps)) u10000))
        (supplier-amount (- final-amount platform-fee))
    )
        (asserts! (is-eq tx-sender (get buyer invoice-data)) err-unauthorized)
        (asserts! (is-eq (get status invoice-data) "approved") err-not-approved)
        (asserts! (< stacks-block-height (+ (get due-date invoice-data) u1440)) err-invoice-expired) ;; 10 days grace
        
        ;; Transfer payment to contract
        (try! (stx-transfer? final-amount tx-sender (as-contract tx-sender)))
        
        ;; Transfer to supplier
        (try! (as-contract (stx-transfer? supplier-amount tx-sender (get supplier invoice-data))))
        
        ;; Update invoice
        (map-set invoices
            { invoice-id: invoice-id }
            (merge invoice-data {
                status: "paid",
                payment-date: (some stacks-block-height),
                discount-applied: early-discount,
                penalty-applied: late-penalty,
                final-amount: final-amount
            })
        )
        
        ;; Record payment history
        (map-set payment-history
            { payment-id: payment-id }
            {
                invoice-id: invoice-id,
                buyer: tx-sender,
                supplier: (get supplier invoice-data),
                amount: final-amount,
                payment-block: stacks-block-height,
                payment-method: (if is-early "early" "manual"),
                discount: early-discount,
                penalty: late-penalty
            }
        )
        
        ;; Update buyer stats
        (map-set buyers
            { buyer: tx-sender }
            (merge buyer-data {
                total-paid: (+ (get total-paid buyer-data) final-amount),
                credit-used: (- (get credit-used buyer-data) base-amount)
            })
        )
        
        ;; Update supplier stats
        (map-set suppliers
            { supplier: (get supplier invoice-data) }
            (merge supplier-data {
                total-received: (+ (get total-received supplier-data) supplier-amount)
            })
        )
        
        ;; Update relationship
        (match (get-business-relationship tx-sender (get supplier invoice-data))
            rel-data (map-set business-relationships
                { buyer: tx-sender, supplier: (get supplier invoice-data) }
                (merge rel-data {
                    total-transactions: (+ (get total-transactions rel-data) u1),
                    total-volume: (+ (get total-volume rel-data) final-amount)
                })
            )
            true ;; No existing relationship, that's ok
        )
        
        (var-set next-payment-id (+ payment-id u1))
        (ok payment-id)
    )
)

;; Create payment schedule for automated payment
(define-public (create-payment-schedule
    (invoice-id uint)
    (scheduled-date uint)
    (auto-pay bool)
)
    (let (
        (schedule-id (var-get next-schedule-id))
        (invoice-data (unwrap! (get-invoice invoice-id) err-not-found))
    )
        (asserts! (is-eq tx-sender (get buyer invoice-data)) err-unauthorized)
        (asserts! (is-eq (get status invoice-data) "approved") err-not-approved)
        (asserts! (>= scheduled-date stacks-block-height) err-invalid-input)
        
        (map-set payment-schedules
            { schedule-id: schedule-id }
            {
                invoice-id: invoice-id,
                buyer: tx-sender,
                supplier: (get supplier invoice-data),
                scheduled-date: scheduled-date,
                amount: (get amount invoice-data),
                auto-pay: auto-pay,
                executed: false,
                execution-date: none
            }
        )
        
        (var-set next-schedule-id (+ schedule-id u1))
        (ok schedule-id)
    )
)

;; Execute scheduled payment
(define-public (execute-scheduled-payment (schedule-id uint))
    (let (
        (schedule-data (unwrap! (get-payment-schedule schedule-id) err-not-found))
        (invoice-id (get invoice-id schedule-data))
    )
        (asserts! (>= stacks-block-height (get scheduled-date schedule-data)) err-payment-not-due)
        (asserts! (not (get executed schedule-data)) err-payment-already-made)
        (asserts! 
            (or 
                (is-eq tx-sender (get buyer schedule-data))
                (get auto-pay schedule-data)
            )
            err-unauthorized
        )
        
        ;; Execute payment
        (try! (pay-invoice invoice-id))
        
        ;; Mark schedule as executed
        (map-set payment-schedules
            { schedule-id: schedule-id }
            (merge schedule-data {
                executed: true,
                execution-date: (some stacks-block-height)
            })
        )
        
        (ok true)
    )
)

;; Record delivery
(define-public (record-delivery
    (invoice-id uint)
    (items-delivered (list 10 (string-utf8 100)))
    (quantity-delivered uint)
    (tracking-hash (string-ascii 64))
)
    (let (
        (delivery-id (var-get next-delivery-id))
        (invoice-data (unwrap! (get-invoice invoice-id) err-not-found))
    )
        (asserts! (is-eq tx-sender (get supplier invoice-data)) err-unauthorized)
        (asserts! (is-eq (get status invoice-data) "approved") err-not-approved)
        
        (map-set deliveries
            { delivery-id: delivery-id }
            {
                invoice-id: invoice-id,
                supplier: tx-sender,
                buyer: (get buyer invoice-data),
                delivery-date: stacks-block-height,
                received-date: none,
                items-delivered: items-delivered,
                quantity-delivered: quantity-delivered,
                quality-score: none,
                confirmed: false,
                tracking-hash: tracking-hash
            }
        )
        
        (var-set next-delivery-id (+ delivery-id u1))
        (ok delivery-id)
    )
)

;; Confirm delivery receipt
(define-public (confirm-delivery 
    (delivery-id uint) 
    (quality-score uint)
)
    (let (
        (delivery-data (unwrap! (get-delivery delivery-id) err-not-found))
    )
        (asserts! (is-eq tx-sender (get buyer delivery-data)) err-unauthorized)
        (asserts! (<= quality-score u100) err-invalid-input)
        (asserts! (not (get confirmed delivery-data)) err-already-approved)
        
        (map-set deliveries
            { delivery-id: delivery-id }
            (merge delivery-data {
                received-date: (some stacks-block-height),
                quality-score: (some quality-score),
                confirmed: true
            })
        )
        (ok true)
    )
)

;; Establish business relationship
(define-public (establish-relationship 
    (supplier principal) 
    (credit-terms uint)
)
    (let (
        (buyer-data (unwrap! (get-buyer tx-sender) err-not-found))
        (supplier-data (unwrap! (get-supplier supplier) err-not-found))
    )
        (asserts! (get active buyer-data) err-not-active)
        (asserts! (get active supplier-data) err-not-active)
        
        (map-set business-relationships
            { buyer: tx-sender, supplier: supplier }
            {
                established-block: stacks-block-height,
                total-transactions: u0,
                total-volume: u0,
                average-payment-delay: u0,
                active: true,
                credit-terms: credit-terms,
                trust-score: u50
            }
        )
        (ok true)
    )
)

;; Create financing agreement (for suppliers needing working capital)
(define-public (create-financing-agreement
    (supplier principal)
    (credit-amount uint)
    (interest-rate-bps uint)
    (term-blocks uint)
)
    (let (
        (agreement-id (var-get next-agreement-id))
        (supplier-data (unwrap! (get-supplier supplier) err-not-found))
    )
        (asserts! (get verified supplier-data) err-unauthorized)
        (asserts! (> credit-amount u0) err-invalid-input)
        (asserts! (> term-blocks u0) err-invalid-input)
        
        (map-set financing-agreements
            { agreement-id: agreement-id }
            {
                supplier: supplier,
                financier: tx-sender,
                credit-amount: credit-amount,
                interest-rate-bps: interest-rate-bps,
                term-blocks: term-blocks,
                start-block: stacks-block-height,
                end-block: (+ stacks-block-height term-blocks),
                amount-used: u0,
                amount-repaid: u0,
                active: true
            }
        )
        
        (var-set next-agreement-id (+ agreement-id u1))
        (ok agreement-id)
    )
)

;; Admin: Verify buyer
(define-public (verify-buyer (buyer principal))
    (let (
        (buyer-data (unwrap! (get-buyer buyer) err-not-found))
    )
        (asserts! (is-eq tx-sender contract-owner) err-owner-only)
        
        (map-set buyers
            { buyer: buyer }
            (merge buyer-data { verified: true })
        )
        (ok true)
    )
)

;; Admin: Verify supplier
(define-public (verify-supplier (supplier principal))
    (let (
        (supplier-data (unwrap! (get-supplier supplier) err-not-found))
    )
        (asserts! (is-eq tx-sender contract-owner) err-owner-only)
        
        (map-set suppliers
            { supplier: supplier }
            (merge supplier-data { verified: true })
        )
        (ok true)
    )
)

;; Admin: Update buyer credit limit
(define-public (update-credit-limit (buyer principal) (new-limit uint))
    (let (
        (buyer-data (unwrap! (get-buyer buyer) err-not-found))
    )
        (asserts! (is-eq tx-sender contract-owner) err-owner-only)
        (asserts! (<= new-limit (var-get max-credit-limit)) err-exceeds-limit)
        
        (map-set buyers
            { buyer: buyer }
            (merge buyer-data { credit-limit: new-limit })
        )
        (ok true)
    )
)

;; Admin: Update platform fee
(define-public (update-platform-fee (new-fee-bps uint))
    (begin
        (asserts! (is-eq tx-sender contract-owner) err-owner-only)
        (asserts! (<= new-fee-bps u500) err-invalid-input) ;; Max 5%
        (var-set platform-fee-bps new-fee-bps)
        (ok true)
    )
)

;; Toggle buyer status
(define-public (toggle-buyer-status)
    (let (
        (buyer-data (unwrap! (get-buyer tx-sender) err-not-found))
    )
        (map-set buyers
            { buyer: tx-sender }
            (merge buyer-data { active: (not (get active buyer-data)) })
        )
        (ok true)
    )
)

;; Toggle supplier status
(define-public (toggle-supplier-status)
    (let (
        (supplier-data (unwrap! (get-supplier tx-sender) err-not-found))
    )
        (map-set suppliers
            { supplier: tx-sender }
            (merge supplier-data { active: (not (get active supplier-data)) })
        )
        (ok true)
    )
)