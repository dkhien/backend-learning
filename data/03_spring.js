// ================================================================
// MODULE 3 — SPRING INTERNALS
// ================================================================
export default {
  id: "spring", title: "Spring Boot Internals", color: "#2a6614",
  tagClass: "tag-spring", icon: "🌱",
  desc: "Understand what Spring does at startup and at runtime. Knowing Spring's internals lets you read Backbase's code, debug startup failures, and reason about @Transactional without guessing.",
  weeks: [

  {
    id: "spring-w7", num: "Week 7", module: "spring",
    title: "IoC Container & Bean Lifecycle",
    subtitle: "What Spring does at startup — and why Backbase upgrade failures happen here",
    hours: 11, tagClasses: ["tag-spring","tag-time"], tagLabels: ["Spring Internals","~11 hours"],
    ddia: null,
    viz: ["bean-lifecycle"],
    story: "A library upgrade ships and the service no longer starts: one bean is suddenly defined twice, another silently disappeared. Nobody changed that code. Whoever treats Spring as magic can only try random annotations; whoever knows how the container builds beans reads the conditions report and finds the cause.",
    intuition: {
      analogy: "The container is a factory assembly line. It first collects blueprints (bean definitions), then builds each part, plugs in the parts it needs, lets inspectors adjust or wrap it, and only then puts it on the shelf for others to use.",
      breaks: "The line is not strictly one stage for all beans at once: creating one singleton recursively creates its dependencies first. And what lands on the shelf may not be the object you built, because an inspector can swap in a proxy."
    },
    qa: [
      { q: "Constructor injection or field injection?",
        a: "Constructor injection makes dependencies explicit, allows final fields and easy tests without a container, and exposes circular dependencies at startup. Field injection is shorter but hides how much a class depends on." },
      { q: "Why is @Transactional unreliable inside @PostConstruct?",
        a: "@PostConstruct runs on the raw instance before the after-initialisation step creates the proxy, so no interception happens for that call. Run such work from an ApplicationRunner or an ApplicationReadyEvent listener, at the cost of running later in startup." },
      { q: "How does auto-configuration decide to back off?",
        a: "Auto-configuration classes carry conditions such as @ConditionalOnClass, @ConditionalOnProperty and @ConditionalOnMissingBean, and are processed after user configuration. Defining your own bean usually makes the default step aside. Convenience costs visibility, so use the conditions report." },
      { q: "BeanFactory vs ApplicationContext?",
        a: "BeanFactory is the basic container that creates and wires beans. ApplicationContext adds eager singleton creation, automatic post-processor registration, events, resource loading and message sources. Applications almost always use the context." },
      { q: "What is a BeanPostProcessor for, and what is the risk?",
        a: "It can inspect, modify or replace every bean around initialisation; AOP proxies are created this way. The power is global: a slow or faulty one affects all beans, and beans it depends on are created early and may miss processing." },
      { q: "How do you handle two beans of the same type?",
        a: "Mark one @Primary, select with @Qualifier, or make a default conditional on the other being absent. @Primary is simple but implicit; @Qualifier is explicit but spreads names through the code." }
    ],
    objectives: [
      "Describe the full bean lifecycle from instantiation through @PostConstruct to @PreDestroy",
      "Write a BeanPostProcessor that hooks into every bean creation event",
      "Explain how @Conditional annotations gate autoconfiguration",
      "Use /actuator/conditions to debug why a bean did or did not get created",
      "Resolve a ConflictingBeanDefinitionException caused by a Backbase starter"
    ],
    setup: {
      desc: "Uses the starter app with the db profile, so DataSource autoconfiguration is active for lab 2. Actuator endpoints are already exposed. No lab kit? Use the manual commands below.",
      steps: [{
        text: "Start Postgres (Windows: <code>.\\labs\\lab.ps1</code> with the same verbs):",
        code: "./labs/lab.sh up db",
        lang: "bash"
      },
      {
        text: "Run the app. Without the <code>db</code> profile, DataSourceAutoConfiguration shows as excluded:",
        code: "./labs/lab.sh app db",
        lang: "bash"
      },
      {
        text: "Fallback only (your own app): add to pom.xml:",
        code:
`<dependency>
  <groupId>org.springframework.boot</groupId>
  <artifactId>spring-boot-starter-web</artifactId>
</dependency>
<dependency>
  <groupId>org.springframework.boot</groupId>
  <artifactId>spring-boot-starter-actuator</artifactId>
</dependency>`,
        lang: "yaml"
      },
      {
        text: "Fallback only: enable all actuator endpoints in application.yml:",
        code:
`management:
  endpoints:
    web:
      exposure:
        include: "*"`,
        lang: "yaml"
      }]
    },
    labs: [
      {
        num: 1, title: "Hook into the container with a BeanPostProcessor",
        goal: "The best way to understand Spring's container is to instrument it. Write a BeanPostProcessor that runs for every single bean the container creates.",
        setup: {
          desc: "Use the banking-app from Week 3. All lab steps run in that existing app — no new project needed.",
          steps: [{
            text: "Make sure the app starts cleanly with <code>./labs/lab.sh app db</code> (fallback: mvn spring-boot:run or IntelliJ). You should see Spring startup logs and /actuator/health returning UP at http://localhost:8080/actuator/health"
          }]
        },
        explore: [
          {
            predict: {
              ask: "You write only a handful of classes. Roughly how many beans will the log show?",
              answer: "Far more than you wrote, typically in the hundreds, because auto-configuration registers infrastructure beans. A few beans created before your post-processor is registered do not appear."
            },
            text: "Write a class that implements BeanPostProcessor with both methods. Log the bean name and class for every bean. Start the app and count how many beans were created by a minimal Spring Boot app.",
            reveal: true,
            code:
`@Component
public class BeanObserver implements BeanPostProcessor {
    private static final Logger log =
        LoggerFactory.getLogger(BeanObserver.class);

    @Override
    public Object postProcessBeforeInitialization(
        Object bean, String beanName) {
        // runs before @PostConstruct
        log.info("[BEFORE] {} ({})",
            beanName, bean.getClass().getSimpleName());
        return bean;
    }

    @Override
    public Object postProcessAfterInitialization(
        Object bean, String beanName) {
        // runs after @PostConstruct
        return bean;
    }
}`,
            lang: "java",
            note: "A minimal Spring Boot web app typically creates 200–400 beans. Most are internal Spring infrastructure beans."
          },
          {
            text: "Filter for proxied beans — beans whose class name contains '$$'. Log them with their real class. Add a @Service with @Transactional. Is it proxied? What is its actual class name?",
            code:
`// In postProcessAfterInitialization:
if (bean.getClass().getName().contains("$$")) {
    log.info("[PROXY] {} is wrapped as: {}",
        beanName, bean.getClass().getName());
}`,
            lang: "java",
            note: "CGLIB proxies appear as YourClass$$SpringCGLIB$$0. Any bean with @Transactional, @Async, or @Cacheable gets wrapped this way. This is how Spring adds behaviour without modifying your source code."
          },
          {
            text: "Research: what is the difference between BeanFactory and ApplicationContext? What additional services does ApplicationContext provide that BeanFactory does not?"
          }
        ],
        hints: [
          { label: "Why beans get proxied", body: "Spring creates a CGLIB subclass (proxy) for any bean that needs method interception: @Transactional (wrap method in transaction), @Async (run method on thread pool), @Cacheable (check cache before calling method). The proxy wraps the real bean. When external code calls the method, the proxy intercepts the call and adds the behaviour. This is why self-invocation breaks @Transactional — internal this.method() calls bypass the proxy." }
        ],
        solution: null
      },
      {
        num: 2, title: "Understand autoconfiguration",
        goal: "Spring Boot's 'add a dependency and it works' magic is autoconfiguration. When it breaks — or when you need to override it for Backbase — you need to understand the mechanism.",
        explore: [
          {
            text: "Start the app and hit the conditions endpoint. Find DataSourceAutoConfiguration and read what @Conditional annotations made it activate (or not).",
            code: "curl http://localhost:8080/actuator/conditions | python3 -m json.tool | grep -A5 'DataSource'",
            lang: "bash"
          },
          {
            predict: {
              ask: "With banking.audit.enabled absent, does the app fail, or does AuditConfig just not apply?",
              answer: "It starts normally and AuditConfig is skipped; the conditions report lists it under negativeMatches. It only fails if another bean requires AuditService."
            },
            text: "Write a conditional configuration and test both states.",
            code:
`@Configuration
@ConditionalOnProperty(
    name = "banking.audit.enabled",
    havingValue = "true"
)
public class AuditConfig {
    @Bean
    public AuditService auditService() {
        return new AuditService();
    }
}`,
            lang: "java",
            note: "Test with banking.audit.enabled=true in application.properties, then without it. Hit /actuator/conditions both times and find AuditConfig in the output — it will appear in positiveMatches or negativeMatches."
          },
          {
            text: "Reproduce two kinds of bean conflict. First give two component-scanned classes the same simple name <code>AuditClient</code> in different packages and start the app. Then, instead, declare two @Bean methods returning the same type and inject that type once.",
            note: "Same scanned bean name gives ConflictingBeanDefinitionException. Two candidates of one type give NoUniqueBeanDefinitionException at the injection point: fix it with @Primary or @Qualifier. A custom ObjectMapper bean gives neither: Boot's default is @ConditionalOnMissingBean and backs off. Library starters use that annotation so your bean takes precedence."
          }
        ],
        hints: [
          { label: "Reading the /actuator/conditions output", body: "The response has three sections: positiveMatches (conditions that passed — bean was created), negativeMatches (conditions that failed — bean was NOT created), and unconditionalClasses (always created). Each entry shows which @Conditional annotation was evaluated and what the result was. This is the most useful tool for debugging 'why did Backbase's bean not get created?'" }
        ],
        solution: null
      }
    ],
    refs: [
      { type: "Spring docs", name: "The IoC Container", url: "https://docs.spring.io/spring-framework/docs/current/reference/html/core.html#beans", desc: "Sections 1.1–1.7: bean definitions, dependencies, scopes, lifecycle callbacks." },
      { type: "Spring Boot docs", name: "Creating Auto-configuration", url: "https://docs.spring.io/spring-boot/docs/current/reference/html/features.html#features.developing-auto-configuration", desc: "How @Conditional gates autoconfiguration. Essential for understanding Backbase starters." }
    ],
    checklist: [
      "BeanPostProcessor logs every bean — counted total beans at startup",
      "Identified all proxied beans and the annotations that caused them",
      "Used /actuator/conditions to explain a conditional bean activating or not",
      "Reproduced a bean definition conflict and resolved it with @ConditionalOnMissingBean",
      "Can explain the difference between BeanFactory and ApplicationContext"
    ]
  },

  {
    id: "spring-w8", num: "Week 8", module: "spring",
    title: "AOP, @Transactional & Spring Security Filter Chain",
    subtitle: "The proxy mechanism behind Spring's most critical features — and how Backbase auth hooks in",
    hours: 12, tagClasses: ["tag-spring","tag-time"], tagLabels: ["Spring Internals","~12 hours"],
    ddia: null,
    story: "A payment method is annotated @Transactional, tests pass, and in production a failed validation leaves a saved payment row behind. The annotation is right there in the code. The call came from another method of the same class, so Spring never saw it and no transaction was started.",
    intuition: {
      analogy: "A proxy is a receptionist in front of an expert. Visitors from outside pass the receptionist, who opens a file (transaction) before and closes it after. When the expert asks themself a question, nobody goes through reception, so no file is opened.",
      breaks: "A receptionist is a separate person you could notice; the proxy is invisible and has the same type as your class. And with AspectJ weaving the behaviour is compiled into the class itself, so self-calls are then intercepted."
    },
    setup: {
      desc: "Uses the starter app with the db profile; spring-boot-starter-aop and JPA are already there. No lab kit? Use the manual commands below.",
      steps: [
        { text: "Start Postgres:", code: "./labs/lab.sh up db", lang: "bash" },
        { text: "Let Hibernate create your lab tables for this week (put your classes under <code>com.banking.app</code>):", code: "SPRING_JPA_HIBERNATE_DDLAUTO=update ./labs/lab.sh app db", lang: "bash" },
        { text: "Fallback: the app from Week 7 with spring-boot-starter-aop, spring-boot-starter-data-jpa and a datasource." }
      ]
    },
    qa: [
      { q: "Why does self-invocation skip @Transactional?",
        a: "In the default proxy-based AOP, advice runs only when the call goes through the proxy. this.method() goes straight to the target object. Move the method to another bean, or accept the complexity of self-injection, TransactionTemplate or AspectJ weaving." },
      { q: "Which exceptions roll back by default?",
        a: "RuntimeException and Error roll back; checked exceptions do not unless rollbackFor says so. Catching an exception inside the method hides it from the interceptor, so the transaction commits unless it was already marked rollback-only." },
      { q: "REQUIRED vs REQUIRES_NEW?",
        a: "REQUIRED joins the current transaction so everything commits or fails together. REQUIRES_NEW suspends it and commits independently, which suits audit records, but holds a second connection at the same time and can exhaust the pool or deadlock on rows the outer transaction locked." },
      { q: "What do you pay for a long @Transactional method?",
        a: "It keeps a database connection and row locks for its whole duration. Remote calls inside it turn a slow partner into pool exhaustion. Shorter transactions need explicit handling of partial failure, such as idempotency or an outbox." },
      { q: "Where does Spring Security sit in a request?",
        a: "It is a servlet filter that delegates to a SecurityFilterChain, so it runs before the DispatcherServlet and your controllers. Authentication and authorisation can therefore reject a request early; method security adds a second, proxy-based check." },
      { q: "JDK proxy or CGLIB proxy?",
        a: "A JDK proxy implements the bean's interfaces; CGLIB subclasses the class, and Spring Boot uses CGLIB by default. Subclassing cannot intercept final or private methods, so annotations on those are not applied by the proxy." }
    ],
    objectives: [
      "Explain how CGLIB proxies implement AOP without modifying source code",
      "Reproduce the self-invocation @Transactional bug and confirm the silent failure",
      "Fix the bug correctly using a separate service class",
      "Distinguish REQUIRED vs REQUIRES_NEW propagation — and explain when each is right in banking",
      "Trace a request through the Spring Security FilterChain"
    ],
    diagram: { type: "aop", caption: "CGLIB proxy interception — how @Transactional actually works", intro: "@Transactional, @Cacheable, and @Async don't modify your code directly — Spring wraps your bean in a CGLIB proxy at startup. When an external caller invokes your method, the proxy intercepts the call first and applies the annotation's behaviour (opening a transaction, checking the cache, dispatching async). The critical trap is self-invocation: when your own method calls another method on the same class, it calls the real bean directly — the proxy is never involved and the annotation is silently ignored. This is the single most common source of @Transactional bugs in production Spring code." },
    labs: [
      {
        num: 1, title: "Break @Transactional with self-invocation",
        goal: "The most common Spring mistake across all experience levels. Reproduce the silent failure, verify it with a transaction name check, understand the mechanism, then fix it correctly.",
        setup: {
          desc: "Create a PaymentService where a non-transactional method calls a @Transactional method of the same class, plus a JPA repository.",
          steps: [{
            code:
`@Service
public class PaymentService {

    private static final Logger log =
        LoggerFactory.getLogger(PaymentService.class);

    @Autowired
    private PaymentRepository repo;

    public void processPayment(Payment p) {
        // Calls a @Transactional method on 'this'
        validateAndNotify(p);
    }

    @Transactional(rollbackFor = Exception.class)
    public void validateAndNotify(Payment p) {
        repo.save(p);
        String txName = TransactionSynchronizationManager
            .getCurrentTransactionName();
        log.info("Transaction name: {}", txName);

        if (p.getAmount().compareTo(BigDecimal.ZERO) < 0) {
            throw new IllegalArgumentException("Negative amount");
        }
    }
}`,
            lang: "java"
          }]
        },
        explore: [
          {
            predict: {
              ask: "validateAndNotify() is @Transactional and throws. Will the saved row be rolled back?",
              answer: "No. The call is this.validateAndNotify(), which skips the proxy, so there is no surrounding transaction. repo.save() already committed on its own before the exception."
            },
            text: "Call processPayment with a negative amount. Does it roll back the save()? Check the database to verify.",
            note: "Expected (broken) behaviour: the row stays even though validateAndNotify() throws. The self-call bypassed the proxy, so no method-level transaction started and save() committed in its own short transaction."
          },
          {
            text: "Read the log line showing the transaction name inside validateAndNotify(). When called via self-invocation it will be null. When called from an external class it will show the transaction name. Verify both cases.",
            note: "null transaction name = no transaction context = the @Transactional annotation had no effect."
          },
          {
            text: "Draw the call flow on paper: external caller → proxy → real PaymentService.processPayment() → this.validateAndNotify() (direct, no proxy). Mark exactly where the proxy steps out of the picture."
          },
          {
            text: "Fix the bug by moving validateAndNotify() to a separate @Service class. Call it via injection. Re-run the test and verify the rollback now works correctly.",
            code:
`@Service
public class PaymentValidationService {

    @Autowired
    private PaymentRepository repo;

    @Transactional(rollbackFor = Exception.class)
    public void validateAndNotify(Payment p) {
        // Now intercepted by ITS OWN proxy
        repo.save(p);
        if (p.getAmount().compareTo(BigDecimal.ZERO) < 0) {
            throw new IllegalArgumentException("Negative amount");
        }
    }
}`,
            lang: "java"
          }
        ],
        hints: [
          { label: "Why fix (c) — REQUIRES_NEW — does not work", body: "Adding REQUIRES_NEW to validateAndNotify() does not fix self-invocation. REQUIRES_NEW is implemented on the proxy, not on the method. The self-call this.validateAndNotify() bypasses the proxy entirely — Spring never gets a chance to start a new transaction. Fix (a) — separate class — is always the cleanest. Fix (b) — inject self — works but smells like circular dependency. Fix (c) — REQUIRES_NEW — does not work." }
        ],
        solution: null
      },
      {
        num: 2, title: "REQUIRES_NEW — audit log independence",
        goal: "In banking, audit logs must be written even when the main transaction fails. REQUIRES_NEW creates an independent transaction for exactly this purpose.",
        explore: [
          {
            text: "Build the scenario: mark the PaymentService method @Transactional; it saves a payment and calls AuditService.logAudit() — which uses REQUIRED (default). Throw a RuntimeException after the audit call. Check the database — did the audit log survive?",
            reveal: true,
            code:
`@Service
public class AuditService {

    @Transactional(propagation = Propagation.REQUIRED)
    public void logAudit(String action, Long entityId) {
        auditRepo.save(new AuditEntry(action, entityId));
    }
}`,
            lang: "java",
            note: "With REQUIRED: the audit log is part of the same transaction as the payment. When the payment rolls back, the audit log rolls back too. The audit log is lost."
          },
          {
            predict: {
              ask: "The outer payment transaction rolls back after the audit call returns. What is left in the database?",
              answer: "The audit row stays and the payment row is gone. The inner transaction committed before the outer one failed. While it ran, the request held two connections."
            },
            text: "Change AuditService to REQUIRES_NEW. Repeat the test. Does the audit log survive the payment rollback now?",
            note: "With REQUIRES_NEW: Spring suspends the outer transaction, starts a fresh inner transaction for the audit, commits it immediately, then resumes the outer transaction. The audit log is committed independently."
          },
          {
            text: "Design question: a payment processing flow has these steps — validate → reserve funds → call external payment API → record transfer → send notification. Which steps should share a transaction? Which need their own? Write your answer and reasoning."
          }
        ],
        hints: [
          { label: "REQUIRED vs REQUIRES_NEW — when to use each", body: "REQUIRED (default): join existing transaction if one exists, otherwise create new. All steps are atomic together — any failure rolls everything back. Use for: multi-step operations that must be atomic (debit + credit in a transfer). REQUIRES_NEW: always create a new transaction, suspend any outer transaction. Use for: audit logs (must survive outer rollback), idempotency records, notification events (fire-and-forget). Never use REQUIRES_NEW for the main business logic — it breaks atomicity." }
        ],
        solution: null
      }
    ],
    refs: [
      { type: "Spring docs", name: "Declarative Transaction Management", url: "https://docs.spring.io/spring-framework/docs/current/reference/html/data-access.html#transaction-declarative", desc: "The proxy mechanism explained. Read 'Understanding the Spring Framework Declarative Transaction Mechanism'." },
      { type: "Spring docs", name: "Spring AOP", url: "https://docs.spring.io/spring-framework/docs/current/reference/html/core.html#aop", desc: "Proxy types, pointcuts, advice. Read Sections 5.1–5.8." },
      { type: "Spring Security", name: "Servlet Security Architecture", url: "https://docs.spring.io/spring-security/reference/servlet/architecture.html", desc: "FilterChain diagram — essential for understanding how Backbase auth integrates." }
    ],
    checklist: [
      "Reproduced self-invocation bug — verified save() is NOT rolled back",
      "Confirmed via transaction name log that no transaction exists in the self-called method",
      "Fixed bug with a separate service class — verified rollback works",
      "Demonstrated REQUIRES_NEW: audit log persists when payment rolls back",
      "Can explain all propagation levels and when to use REQUIRED vs REQUIRES_NEW"
    ]
  }

  ] // end spring.weeks
}
