package com.banking.app.controller;

import org.springframework.context.annotation.Profile;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import javax.sql.DataSource;
import java.sql.SQLException;

/** Week 3: HikariCP pool exhaustion. Active with the "db" profile. */
@RestController
@Profile("db")
public class DbLabController {

    private final DataSource dataSource;

    public DbLabController(DataSource dataSource) {
        this.dataSource = dataSource;
    }

    // Holds a pooled connection for 2 seconds.
    @GetMapping("/slow")
    public String slow() throws SQLException {
        try (var conn = dataSource.getConnection();
             var statement = conn.createStatement()) {
            statement.execute("SELECT pg_sleep(2)");
            return "done";
        }
    }
}
