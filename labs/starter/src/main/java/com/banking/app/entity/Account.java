package com.banking.app.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import java.io.Serializable;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

/**
 * Maps to the 'accounts' table seeded in Week 1.
 * Serializable so the Redis cache lab can store it.
 */
@Entity
@Table(name = "accounts")
public class Account implements Serializable {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "customer_id")
    private Integer customerId;

    @Column(name = "account_no", unique = true)
    private String accountNo;

    private BigDecimal balance;

    @Column(name = "branch_id")
    private Integer branchId;

    @Column(name = "opened_at")
    private LocalDate openedAt;

    // Week 3 N+1 lab: lazy relation, ready to use
    @JsonIgnore
    @OneToMany(mappedBy = "account", fetch = FetchType.LAZY)
    private List<Transaction> transactions = new ArrayList<>();

    public Long getId() { return id; }
    public String getAccountNo() { return accountNo; }
    public BigDecimal getBalance() { return balance; }
    public void setBalance(BigDecimal b) { this.balance = b; }
    public Integer getCustomerId() { return customerId; }
    public Integer getBranchId() { return branchId; }
    public LocalDate getOpenedAt() { return openedAt; }
    public List<Transaction> getTransactions() { return transactions; }
}
