package com.banking.app.controller;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.ArrayList;
import java.util.List;

/**
 * JVM lab endpoints (weeks 5 and 6). They need no infrastructure.
 * The boilerplate endpoints are ready; the leak is yours to write.
 */
@RestController
public class LabController {

    // Week 5: GC stress
    @GetMapping("/gc-stress")
    public String gcStress() throws InterruptedException {
        List<byte[]> list = new ArrayList<>();
        for (int i = 0; i < 5000; i++) {
            list.add(new byte[10_240]);
            if (i % 500 == 0) {
                list.clear();
                Thread.sleep(5);
            }
        }
        return "done";
    }

    // Week 6: thread dump
    @GetMapping("/hold")
    public String hold() throws InterruptedException {
        Thread.sleep(30_000);
        return "released";
    }

    // Week 6: memory leak
    // TODO: accumulate data on every request and never clean it up.
    @GetMapping("/leak")
    public String leak() {
        return "not implemented yet";
    }
}
