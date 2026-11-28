package com.banking.app.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import java.io.Serializable;
import java.math.BigDecimal;
import java.time.OffsetDateTime;

/** Maps to the 'transactions' table seeded in Week 1. */
@Entity
@Table(name = "transactions")
public class Transaction implements Serializable {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // Week 3 N+1 lab: owning side of the relation
    @JsonIgnore
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "account_id")
    private Account account;

    @Column(name = "txn_type")
    private String txnType;

    private BigDecimal amount;
    private String status;

    @Column(name = "created_at")
    private OffsetDateTime createdAt;

    @Column(name = "reference_no")
    private String referenceNo;

    @Column(name = "branch_id")
    private Integer branchId;

    public Long getId() { return id; }
    public Account getAccount() { return account; }
    public BigDecimal getAmount() { return amount; }
    public String getStatus() { return status; }
    public String getTxnType() { return txnType; }
    public OffsetDateTime getCreatedAt() { return createdAt; }
    public String getReferenceNo() { return referenceNo; }
}
