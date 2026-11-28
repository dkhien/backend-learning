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
    subtitle: "See how Spring builds beans at startup",
    hours: 11, tagClasses: ["tag-spring","tag-time"], tagLabels: ["Spring Internals","~11 hours"],
    ddia: null,
    viz: ["bean-lifecycle"],
    story: "After a library upgrade the service won't start: one bean is defined twice, another vanished. Nobody touched that code. Watch the bean lifecycle below.",
    intuition: {
      analogy: "An assembly line: collect blueprints (bean definitions), build each part, plug in its needs, let inspectors wrap it, then shelve it.",
      breaks: "Creating one bean builds its dependencies first. Inspectors may swap in a proxy."
    },
    qa: [
      { q: "Constructor or field injection?",
        a: "Constructor injection makes dependencies explicit, allows final fields, tests without a container and exposes circular dependencies early. Field injection is shorter but hides how much a class needs." },
      { q: "Why is @Transactional unreliable in @PostConstruct?",
        a: "@PostConstruct runs on the raw instance before the proxy exists, so nothing intercepts. Use an ApplicationRunner or ApplicationReadyEvent listener; the cost is running later." },
      { q: "How does auto-configuration decide to back off?",
        a: "Its classes carry conditions like @ConditionalOnMissingBean and run after your configuration, so your own bean wins. The cost is visibility; read the conditions report." },
      { q: "BeanFactory vs ApplicationContext?",
        a: "BeanFactory creates and wires beans. ApplicationContext adds eager singletons, post-processors, events, resources and messages. Applications use the context." },
      { q: "What is a BeanPostProcessor, and what is the risk?",
        a: "It can inspect or replace every bean around initialisation; AOP proxies are made this way. The power is global: a slow one slows all beans." },
      { q: "How do you handle two beans of one type?",
        a: "Use @Primary, @Qualifier, or a conditional default. @Primary is simple but implicit; @Qualifier is explicit but spreads names through code." }
    ],
    objectives: [
      "Describe the bean lifecycle from creation to destroy",
      "Write a BeanPostProcessor that sees every bean",
      "Explain how @Conditional gates autoconfiguration",
      "Debug missing beans with /actuator/conditions"
    ],
    setup: {
      desc: "Starter app with db profile; actuator is already exposed. No lab kit? Manual commands.",
      steps: [{
        text: "Start Postgres (Windows: <code>.\\labs\\lab.ps1</code> with the same verbs):",
        code: "./labs/lab.sh up db",
        lang: "bash"
      },
      {
        text: "Run the app. Without <code>db</code>, DataSourceAutoConfiguration shows as excluded:",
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
        goal: "Write a BeanPostProcessor that runs for every bean.",
        setup: {
          desc: "Use the Week 3 banking-app; no new project.",
          steps: [{
            text: "Start the app with <code>./labs/lab.sh app db</code> (fallback: mvn spring-boot:run). /actuator/health should be UP."
          }]
        },
        explore: [
          {
            predict: {
              ask: "You wrote a handful of classes. Roughly how many beans appear in the log?",
              answer: "Hundreds, because auto-configuration registers infrastructure beans. Beans created before your post-processor don't appear."
            },
            text: "Implement BeanPostProcessor, log each bean's name and class, then count beans at startup.",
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
            note: "A minimal web app creates 200–400 beans, mostly Spring infrastructure."
          },
          {
            text: "Log beans whose class name contains '$$'. Add a @Transactional @Service: what is its real class?",
            code:
`// In postProcessAfterInitialization:
if (bean.getClass().getName().contains("$$")) {
    log.info("[PROXY] {} is wrapped as: {}",
        beanName, bean.getClass().getName());
}`,
            lang: "java",
            note: "CGLIB proxies look like YourClass$$SpringCGLIB$$0. @Transactional, @Async and @Cacheable all trigger one."
          },
          {
            text: "Research: what does ApplicationContext add over BeanFactory?"
          }
        ],
        hints: [
          { label: "Why beans get proxied", body: "Beans needing interception (@Transactional, @Async, @Cacheable) get a CGLIB subclass that wraps the real bean. External calls hit the proxy first. Internal this.method() calls bypass it, which is why self-invocation breaks @Transactional." }
        ],
        solution: null
      },
      {
        num: 2, title: "Understand autoconfiguration",
        goal: "See how conditions switch beans on and off.",
        explore: [
          {
            text: "Hit /actuator/conditions and find DataSourceAutoConfiguration. Which @Conditional made it match?",
            code: "curl http://localhost:8080/actuator/conditions | python3 -m json.tool | grep -A5 'DataSource'",
            lang: "bash"
          },
          {
            predict: {
              ask: "banking.audit.enabled is absent. Does the app fail, or AuditConfig just skip?",
              answer: "It starts and AuditConfig is skipped, listed under negativeMatches. It fails only if another bean needs AuditService."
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
            note: "Toggle the property, hit /actuator/conditions, find AuditConfig in positiveMatches or negativeMatches."
          },
          {
            text: "Reproduce two conflicts: two scanned classes named <code>AuditClient</code> in different packages; then two @Bean methods of one type injected once.",
            note: "Same bean name: ConflictingBeanDefinitionException. Two candidates: NoUniqueBeanDefinitionException; fix with @Primary or @Qualifier. Your own ObjectMapper simply wins."
          }
        ],
        hints: [
          { label: "Reading /actuator/conditions", body: "positiveMatches: condition passed, bean created. negativeMatches: condition failed, no bean. unconditionalClasses: always created. Each entry names the condition evaluated." }
        ],
        solution: null
      }
    ],
    refs: [
      { type: "Spring docs", name: "The IoC Container", url: "https://docs.spring.io/spring-framework/docs/current/reference/html/core.html#beans", desc: "Sections 1.1–1.7: definitions, scopes, lifecycle callbacks." },
      { type: "Spring Boot docs", name: "Creating Auto-configuration", url: "https://docs.spring.io/spring-boot/docs/current/reference/html/features.html#features.developing-auto-configuration", desc: "How @Conditional gates autoconfiguration." },
      { type: "Spring Boot docs", name: "Actuator Endpoints", url: "https://docs.spring.io/spring-boot/reference/actuator/endpoints.html", desc: "The conditions and beans endpoints." }
    ],
    checklist: [
      "Logged every bean and counted them",
      "Found proxied beans and their annotations",
      "Explained a conditional bean via /actuator/conditions",
      "Resolved a bean definition conflict",
      "Can contrast BeanFactory and ApplicationContext"
    ]
  },

  {
    id: "spring-w8", num: "Week 8", module: "spring",
    title: "AOP, @Transactional & Security Chain",
    subtitle: "Why proxies make or break @Transactional",
    hours: 12, tagClasses: ["tag-spring","tag-time"], tagLabels: ["Spring Internals","~12 hours"],
    ddia: null,
    story: "A @Transactional payment method fails validation, yet the payment row stays saved. The call came from the same class, so Spring never saw it.",
    intuition: {
      analogy: "A proxy is a receptionist in front of an expert: outsiders pass reception, which opens and closes the file. The expert's own questions skip it.",
      breaks: "A real receptionist is visible; the proxy is not. AspectJ weaving compiles behaviour in, so self-calls get intercepted."
    },
    setup: {
      desc: "Starter app with db profile; AOP and JPA included. No lab kit? See fallback.",
      steps: [
        { text: "Start Postgres:", code: "./labs/lab.sh up db", lang: "bash" },
        { text: "Let Hibernate create this week's tables (put classes under <code>com.banking.app</code>):", code: "SPRING_JPA_HIBERNATE_DDLAUTO=update ./labs/lab.sh app db", lang: "bash" },
        { text: "Fallback: the Week 7 app plus spring-boot-starter-aop, data-jpa and a datasource." }
      ]
    },
    qa: [
      { q: "Why does self-invocation skip @Transactional?",
        a: "Advice runs only when the call goes through the proxy; this.method() hits the target directly. Move the method to another bean, or accept self-injection, TransactionTemplate or AspectJ." },
      { q: "Which exceptions roll back by default?",
        a: "RuntimeException and Error. Checked exceptions need rollbackFor. A caught exception hides from the interceptor, so the transaction commits." },
      { q: "REQUIRED vs REQUIRES_NEW?",
        a: "REQUIRED joins the current transaction: all commit or fail together. REQUIRES_NEW commits independently, good for audit, but holds a second connection and can deadlock on outer locks." },
      { q: "What does a long @Transactional method cost?",
        a: "A connection and row locks for its whole duration. Remote calls inside turn a slow partner into pool exhaustion. Shorter transactions need idempotency or an outbox." },
      { q: "Where does Spring Security sit in a request?",
        a: "In a servlet filter chain before the DispatcherServlet, so it rejects requests early. Method security adds a second, proxy-based check." },
      { q: "JDK proxy or CGLIB proxy?",
        a: "JDK proxy implements interfaces; CGLIB subclasses the class and is Boot's default. Subclassing cannot intercept final or private methods, so annotations there are ignored." }
    ],
    objectives: [
      "Explain how CGLIB proxies implement AOP",
      "Reproduce and fix the self-invocation bug",
      "Choose REQUIRED or REQUIRES_NEW for banking cases",
      "Trace a request through the security filter chain"
    ],
    diagram: { type: "aop", caption: "CGLIB proxy interception — how @Transactional actually works", intro: "@Transactional, @Cacheable and @Async work because Spring wraps your bean in a CGLIB proxy. External calls hit the proxy first. A self-call goes straight to the real bean, so the annotation is silently ignored." },
    labs: [
      {
        num: 1, title: "Break @Transactional with self-invocation",
        goal: "Reproduce the silent failure, understand it, fix it.",
        setup: {
          desc: "PaymentService calls a @Transactional method on itself; add a JPA repository.",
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
              ask: "validateAndNotify() is @Transactional and throws. Is the saved row rolled back?",
              answer: "No. this.validateAndNotify() skips the proxy, so no transaction wraps it. save() already committed."
            },
            text: "Call processPayment with a negative amount. Check the database: is the row there?",
            note: "Row stays: the self-call bypassed the proxy, so save() committed alone."
          },
          {
            text: "Read the transaction name log in validateAndNotify(). Compare self-call versus external call.",
            note: "null name means no transaction: the annotation had no effect."
          },
          {
            text: "Draw the flow: caller → proxy → processPayment() → this.validateAndNotify(). Mark where the proxy drops out."
          },
          {
            text: "Move validateAndNotify() to a separate @Service, inject it, and re-run. Does the rollback work now?",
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
          { label: "Why REQUIRES_NEW does not fix it", body: "REQUIRES_NEW lives in the proxy, and this.validateAndNotify() bypasses the proxy. Cleanest fix: a separate class. Self-injection works but smells like circular dependency. REQUIRES_NEW alone does nothing." }
        ],
        solution: null
      },
      {
        num: 2, title: "REQUIRES_NEW — audit log independence",
        goal: "Write audit logs that survive a failed payment transaction.",
        explore: [
          {
            text: "Payment method is @Transactional, saves, then calls AuditService.logAudit() (REQUIRED). Throw RuntimeException afterwards. Did the audit row survive?",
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
            note: "REQUIRED shares the payment's transaction, so the audit rolls back too."
          },
          {
            predict: {
              ask: "The outer payment rolls back after the audit returns. What remains in the database?",
              answer: "The audit row stays; the payment is gone. The inner transaction committed first. The request held two connections."
            },
            text: "Switch AuditService to REQUIRES_NEW and repeat. Does the audit survive?",
            note: "Spring suspends the outer transaction, commits the audit, then resumes."
          },
          {
            text: "Design: validate → reserve funds → call payment API → record transfer → notify. Which steps share a transaction, which stand alone?"
          }
        ],
        hints: [
          { label: "REQUIRED vs REQUIRES_NEW", body: "REQUIRED (default): joins or starts a transaction; use it for atomic multi-step work like debit plus credit. REQUIRES_NEW: suspends the outer one; use for audit logs and idempotency records. Never for main business logic." }
        ],
        solution: null
      }
    ],
    refs: [
      { type: "Spring docs", name: "Declarative Transaction Management", url: "https://docs.spring.io/spring-framework/docs/current/reference/html/data-access.html#transaction-declarative", desc: "How the proxy mechanism works; read the mechanism section." },
      { type: "Spring docs", name: "Spring AOP", url: "https://docs.spring.io/spring-framework/docs/current/reference/html/core.html#aop", desc: "Proxy types, pointcuts and advice." },
      { type: "Spring Security", name: "Servlet Security Architecture", url: "https://docs.spring.io/spring-security/reference/servlet/architecture.html", desc: "FilterChain diagram: how authentication plugs in." }
    ],
    checklist: [
      "Reproduced self-invocation; save() was not rolled back",
      "Saw a null transaction name in the self-call",
      "Fixed it with a separate service; rollback works",
      "Showed REQUIRES_NEW keeps audit after rollback",
      "Can explain REQUIRED versus REQUIRES_NEW"
    ]
  }

  ] // end spring.weeks
}
