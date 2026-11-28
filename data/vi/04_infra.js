export default {
  id: "infra",
  title: "Cloud & Kubernetes",
  desc: "Đưa app Spring Boot vào container, deploy lên Kubernetes, cấu hình health probe đúng, viết Helm chart. Đây chính là cách việc upgrade và deploy Backbase diễn ra.",
  weeks: {
    "infra-w9": {
      num: "Tuần 9",
      title: "Docker & Containerisation",
      subtitle: "Build image production gọn nhẹ và tránh bẫy bộ nhớ của JVM",
      tagLabels: ["Cloud/K8s", "~11 giờ"],
      objectives: [
        "Giải thích image layer và vì sao thứ tự quan trọng",
        "Viết Dockerfile multi-stage với layertools",
        "Đặt JVM memory flag cho container",
        "Dựng Compose stack có health check"
      ],
      story: "Sửa một dòng mà ship mất chín phút vì mỗi lần build lại upload jar 100 MB. Rồi production kill container ở giới hạn 512 MB. Thử cache bên dưới.",
      intuition: {
        analogy: "Image là chồng tờ giấy trong suốt. Build lại dùng lại các tờ từ dưới lên tới khi có tờ đổi. Đặt thứ ít đổi ở dưới.",
        breaks: "Sau layer đổi đầu tiên, mọi layer sau đều build lại. File bị xóa vẫn nằm ẩn ở layer dưới. CI runner mới có cache rỗng."
      },
      setup: {
        desc: "Đóng gói starter app. Tắt lab kit trước để trống port.",
        steps: [
          {
            text: "Tắt lab kit và build jar. Chạy lệnh Docker của tuần này từ labs/starter:"
          }
        ]
      },
      labs: [
        {
          title: "Viết Dockerfile production",
          goal: "Bắt đầu ngây thơ, đo vấn đề, rồi cải thiện Dockerfile từng bước.",
          setup: {
            desc: "Dùng jar từ phần setup của tuần. Viết Dockerfile trong labs/starter.",
            steps: [
              {
                text: "Không có lab kit? Build banking-app Tuần 3 (Dockerfile cần target/myapp.jar):"
              }
            ]
          },
          explore: [
            {
              text: "Viết Dockerfile ngây thơ copy fat jar. Build và ghi lại image size và thời gian build.",
              note: "Đây là mốc gốc, thường 300-500 MB."
            },
            {
              text: "Đổi một file source và build lại. Layer nào build lại, mất bao lâu?",
              note: "Mục tiêu: đổi code chỉ build lại layer application nhỏ.",
              predict: {
                ask: "Bạn đổi một dòng Java với COPY cả jar. Cái gì được build và push lại?",
                answer: "Cả layer jar, kể cả dependency. Docker cache theo instruction, không theo file trong jar."
              }
            },
            {
              text: "Chạy layertools để xem Spring Boot tách fat jar thế nào:",
              note: "Bản mới ưu tiên -Djarmode=tools. 'dependencies' hiếm đổi; 'application' đổi mỗi lần build."
            },
            {
              text: "Không có -Xmx trong container 512 MB thì cái gì giới hạn heap? Flag nào sửa? Sao không 100%?",
              note: "Metaspace, thread stack và direct buffer cũng cần bộ nhớ. 100% dễ gây OOMKill."
            },
            {
              text: "Viết Dockerfile multi-stage: base temurin 21-jre-alpine, layer đúng thứ tự, JVM flag."
            }
          ],
          hints: [
            {
              label: "Cấu trúc multi-stage và JVM flag",
              body: "Stage builder: eclipse-temurin:21-jdk-alpine, chạy layertools extract. Runtime: 21-jre-alpine, user không phải root, layer theo thứ tự. ENTRYPOINT: java -XX:+UseContainerSupport -XX:MaxRAMPercentage=75.0 -XX:+UseZGC org.springframework.boot.loader.launch.JarLauncher"
            }
          ]
        },
        {
          title: "Compose stack với health check",
          goal: "Cố tình gặp startup race, rồi sửa bằng health check.",
          setup: {
            desc: "Build image Lab 1 thành my-banking-app:latest. Với labs/starter, app cần SPRING_PROFILES_ACTIVE=db,redis và SPRING_LIQUIBASE_ENABLED=false.",
            steps: [
              {
                text: "Từ labs/starter, build image và kiểm tra nó đã tồn tại:"
              }
            ]
          },
          explore: [
            {
              text: "Viết docker-compose.yml với app, Postgres và Redis. Khởi động. Race nào xuất hiện?",
              note: "App kết nối trước khi Postgres sẵn sàng và thoát với 'Connection refused'.",
              predict: {
                ask: "postgres đứng trước app, không có health check. Database đã sẵn sàng khi app kết nối chưa?",
                answer: "Chưa chắc. Compose sắp thứ tự start container, không phải readiness. Init database lần đầu đủ chậm để thua race."
              }
            },
            {
              text: "Tìm cú pháp healthcheck và depends_on condition: service_healthy. Viết một cái cho Postgres, một cho Redis.",
              note: "Postgres: pg_isready. Redis: redis-cli ping."
            },
            {
              text: "Thêm health check và khởi động lại. Race hết chưa? Đo từ 'docker compose up' tới request đầu."
            }
          ]
        }
      ],
      refs: [
        {
          desc: "Layer caching, multi-stage build, image size."
        },
        {
          desc: "Spring Boot layertools và Buildpacks."
        }
      ],
      qa: [
        {
          q: "Vì sao thứ tự instruction trong Dockerfile quan trọng?",
          a: "Build dùng lại layer cache tới instruction đổi đầu tiên, rồi build lại mọi thứ sau nó. Để thứ ổn định trước, hay đổi sau. Cái giá: Dockerfile dài hơn, gắn với cấu trúc build."
        },
        {
          q: "Multi-stage build đem lại gì?",
          a: "Công cụ build nằm ở một stage; stage cuối chỉ copy kết quả lên JRE gọn nhẹ. Nhỏ và an toàn hơn. Cái giá: công cụ bạn quen có thể thiếu khi debug."
        },
        {
          q: "Vì sao không đặt MaxRAMPercentage bằng 100?",
          a: "Giới hạn tính cho cả process, không chỉ heap. Metaspace, thread stack và direct buffer cần chỗ, nếu không kernel OOM-kill. 75 là điểm xuất phát; hãy đo."
        },
        {
          q: "depends_on service_healthy hay retry logic trong app?",
          a: "Health condition chỉ sắp thứ tự khởi động trong Compose; vô ích nếu database restart sau đó, và Kubernetes bỏ qua nó. Dùng ở local; dựa vào retry của app ở production."
        },
        {
          q: "Layered jar hay fat jar?",
          a: "Layered: đổi code chỉ push layer application nhỏ. Fat jar: đơn giản, nhưng mỗi thay đổi thay toàn bộ dependency. Layered đáng giá khi deploy thường xuyên."
        }
      ],
      checklist: [
        "Viết Dockerfile multi-stage trước khi xem đáp án",
        "Đo image size ngây thơ vs tối ưu",
        "Xác nhận layer cache hit khi chỉ đổi code",
        "Kiểm tra heap size trong container",
        "Tái hiện và sửa startup race"
      ]
    },
    "infra-w9b": {
      num: "Tuần 9b",
      title: "Kubernetes: bức tranh toàn cảnh",
      subtitle: "Mỗi object Kubernetes để làm gì và label nối chúng ra sao",
      tagLabels: ["Cloud/K8s", "~8 giờ"],
      objectives: [
        "Giải thích control loop của Kubernetes bằng lời đơn giản",
        "Cho thấy vì sao Pod trần xoá là mất còn Pod có owner thì về lại",
        "Rollout, làm hỏng và rollback một Deployment",
        "Expose Pod bằng Service và Ingress"
      ],
      story: "Lúc 02:00 một VM reboot và hai container payment biến mất. Không ai restart cho tới khi khách phàn nàn. Thử simulation cluster bên dưới.",
      intuition: {
        analogy: "Như máy điều nhiệt: bạn đặt 21 °C một lần và các control loop liên tục thu hẹp khoảng cách. Pod là những cái lò sưởi thay được.",
        breaks: "Việc sửa không tức thì, và hai controller có thể giằng co một field."
      },
      terms: [
        {
          def: "Vòng lặp so desired state với thực tế và thu hẹp khoảng cách."
        },
        {
          def: "Đơn vị chạy nhỏ nhất: các container chung một IP. Dùng-bỏ; bản thay thế có IP mới."
        },
        {
          def: "Giữ N Pod khớp selector luôn chạy. Nó chỉ đếm; không bao giờ cập nhật Pod."
        },
        {
          def: "Sở hữu ReplicaSet và chuyển Pod từ cũ sang mới. Rollback scale bản cũ lên lại."
        },
        {
          def: "Tag key/value và truy vấn selector. ReplicaSet và Service tìm Pod bằng cách này."
        },
        {
          def: "IP và DNS name ổn định, load-balance tới các Pod Ready khớp selector."
        },
        {
          def: "Luật định tuyến HTTP, cộng với controller riêng chạy proxy thật."
        },
        {
          def: "Cấu hình được inject. Secret chỉ mã hóa base64, không phải encrypt."
        }
      ],
      setup: {
        desc: "Lab chạy trên minikube với kubectl. Bạn không cần app riêng.",
        steps: [
          {
            text: "Cài minikube và kubectl. Docker phải đang chạy."
          },
          {
            text: "Khởi động cluster và kiểm tra node đã Ready:"
          },
          {
            text: "Mở hai terminal: theo dõi ở một, thao tác ở cái kia."
          }
        ]
      },
      labs: [
        {
          title: "Pod trần và ReplicaSet",
          goal: "Xoá Pod trần và Pod có owner. Xem ai đưa Pod trở lại.",
          explore: [
            {
              text: "Tạo một Pod trần (không owner) và chờ tới khi nó Running.",
              note: "Nhấn Ctrl+C khi STATUS là Running."
            },
            {
              text: "Xoá nó, rồi liệt kê Pod lại.",
              predict: {
                ask: "Kubernetes có tạo Pod thay thế cho <code>bare</code> không?",
                answer: "Không. Không ai sở hữu nó, nên không controller nào có số lượng mong muốn để khôi phục."
              }
            },
            {
              text: "Lưu ReplicaSet này thành <code>rs.yaml</code>. Selector và label template khớp: đó là cách nó tìm Pod."
            },
            {
              text: "Apply rồi kiểm tra ai sở hữu các Pod.",
              note: "Mỗi Pod có ownerReference trỏ tới rs-demo."
            },
            {
              text: "Ở terminal 2 bắt đầu theo dõi; ở terminal 1 xoá một trong ba Pod.",
              predict: {
                ask: "Vài giây sau watch hiện bao nhiêu Pod? Có gì khác?",
                answer: "Vẫn ba. ReplicaSet tạo Pod mới với tên và IP mới."
              }
            },
            {
              text: "Đổi image trong rs.yaml thành nginx:1.26 rồi apply. Kiểm tra image của từng Pod.",
              predict: {
                ask: "Các Pod đang chạy có chuyển sang nginx:1.26 không?",
                answer: "Không. ReplicaSet chỉ giữ số lượng. Deployment mới thêm cập nhật an toàn (Lab 2)."
              }
            },
            {
              text: "Dọn dẹp.",
              note: "Pod cũng mất theo: ReplicaSet sở hữu chúng."
            }
          ],
          hints: [
            {
              label: "Pod kẹt ở Pending hoặc ImagePullBackOff",
              body: "Chạy <code>kubectl describe pod NAME</code> và đọc Events. ImagePullBackOff: gõ sai image hoặc không có internet. Pending: thiếu CPU hoặc memory (thử <code>minikube start --memory=4096</code>)."
            }
          ]
        },
        {
          title: "Deployment: rollout, bản lỗi, rollback",
          goal: "Rollout Deployment, phát hành image hỏng, rồi hoàn tác.",
          explore: [
            {
              text: "Tạo một Deployment ba replica và xem nó đã tạo ra những gì.",
              note: "Một ReplicaSet web-HASH và ba Pod. Hash định danh phiên bản Pod template."
            },
            {
              text: "Ở terminal 2, theo dõi các ReplicaSet."
            },
            {
              text: "Ở terminal 1, đổi image.",
              predict: {
                ask: "Sau rollout có bao nhiêu ReplicaSet, mỗi cái bao nhiêu Pod?",
                answer: "Hai: cái mới có 3, cái cũ có 0. Cái cũ là đích rollback."
              }
            },
            {
              text: "Xem lịch sử revision và chiến lược cập nhật.",
              note: "Mặc định: surge 25%, unavailable 25%. Với 3 replica: thêm 1 Pod, thiếu 0."
            },
            {
              text: "Phát hành một bản hỏng: một image tag không tồn tại.",
              predict: {
                ask: "Người dùng có thấy lỗi trong lúc rollout hỏng này không?",
                answer: "Không. Pod mới không bao giờ Ready, nên không Pod cũ nào bị xoá. Pod cũ vẫn phục vụ."
              }
            },
            {
              text: "Rollback và xác nhận ReplicaSet nào đang hoạt động lại.",
              note: "undo khôi phục Pod template trước đó. Giữ Deployment này cho Lab 3."
            }
          ],
          hints: [
            {
              label: "set image báo không tìm thấy container",
              body: "Phần trước dấu = là tên container, không phải tên Deployment. Liệt kê bằng <code>kubectl get deploy web -o jsonpath='{.spec.template.spec.containers[*].name}'</code>."
            },
            {
              label: "Làm cho rollout history dễ đọc",
              body: "Annotate sau mỗi thay đổi để history có lý do: <code>kubectl annotate deployment/web kubernetes.io/change-cause='nginx 1.27'</code>."
            }
          ]
        },
        {
          title: "Service và label",
          goal: "Giữ địa chỉ ổn định; làm hỏng selector và port, tìm lỗi bằng endpoints.",
          explore: [
            {
              text: "Expose Deployment và so sánh Service với các Pod của nó.",
              note: "ClusterIP không bao giờ đổi. Endpoints liệt kê đúng IP của các Pod Ready."
            },
            {
              text: "Gọi Service bằng tên từ một Pod dùng một lần bên trong cluster.",
              note: "DNS của cluster phân giải <code>web</code> ra ClusterIP. Bạn thấy trang chào của nginx."
            },
            {
              text: "Xoá một Pod, chờ Pod thay thế, rồi so sánh lại.",
              predict: {
                ask: "Cái gì đổi: IP Pod, ClusterIP của Service, danh sách endpoints?",
                answer: "IP Pod và endpoints đổi. ClusterIP và DNS name thì không."
              }
            },
            {
              text: "Làm hỏng selector bằng một lỗi gõ một chữ rồi gọi Service lần nữa.",
              predict: {
                ask: "Các Pod vẫn khỏe. Request giờ làm gì?",
                answer: "Nó fail: endpoints hiện &lt;none&gt;. Hãy kiểm tra <code>kubectl get endpoints</code> trước."
              }
            },
            {
              text: "Sửa selector, rồi làm hỏng port thay vào đó và gọi lại.",
              predict: {
                ask: "Endpoints đã về, giờ là port 8081. Request có chạy không?",
                answer: "Không, connection refused. Selector khớp nhưng không gì lắng nghe ở 8081."
              },
              note: "Sửa lại với targetPort 80 trước bước tiếp theo."
            },
            {
              text: "Đưa một Pod ra khỏi app bằng cách đổi label của nó.",
              predict: {
                ask: "Pod bị đổi label sẽ ra sao, và có bao nhiêu Pod app=web?",
                answer: "Nó vẫn chạy nhưng rời Service; một Pod thay thế được tạo. Ba Pod app=web cộng một Pod mồ côi."
              }
            }
          ],
          hints: [
            {
              label: "Endpoints rỗng dù label trông giống hệt",
              body: "So sánh <code>kubectl get svc web -o jsonpath='{.spec.selector}'</code> với <code>kubectl get pods --show-labels</code>. Mọi cặp phải khớp. Nếu khớp, kiểm tra readiness trong <code>kubectl describe pod</code>."
            },
            {
              label: "port, targetPort và containerPort",
              body: "<code>port</code> là cái client dùng; <code>targetPort</code> là nơi Pod lắng nghe; <code>containerPort</code> chủ yếu để tham khảo."
            }
          ]
        },
        {
          title: "Ingress: hai path, hai Service",
          goal: "Route hai path tới hai Service và tái hiện 404, 503, 502.",
          setup: {
            desc: "minikube có ingress-nginx dưới dạng addon. Lệnh này cài và chờ.",
            steps: [
              {}
            ]
          },
          explore: [
            {
              text: "Tạo hai app nhỏ trả lời bằng tên Pod, mỗi app sau một Service ở port 80.",
              note: "Mỗi response cho biết Service nào xử lý."
            },
            {
              text: "Lưu Ingress này thành <code>ingress.yaml</code>: host demo.local, /foo tới foo, /bar tới bar."
            },
            {
              text: "Apply rồi port-forward tới controller. Để nó chạy; từ giờ dùng terminal 2.",
              note: "<code>minikube tunnel</code> là phương án thay thế."
            },
            {
              text: "Gửi bốn request.",
              predict: {
                ask: "Mỗi trong bốn request trả về gì?",
                answer: "/foo và /bar trả tên Pod. /baz và Host sai đều nhận 404 từ controller."
              }
            },
            {
              text: "Làm hỏng selector của Service foo rồi gọi /foo lần nữa.",
              predict: {
                ask: "Rule Ingress không đổi. Status nào trả về?",
                answer: "503. Rule khớp, nhưng Service không có endpoint."
              }
            },
            {
              text: "Khôi phục selector, trỏ targetPort tới port 9999, rồi gọi /foo lần nữa.",
              predict: {
                ask: "Endpoints có nhưng trỏ port 9999. Status nào?",
                answer: "502 Bad Gateway: upstream từ chối. 404 không rule, 503 không endpoint, 502 bị từ chối, 504 chậm."
              }
            },
            {
              text: "Sửa lại port, rồi xem log của controller.",
              note: "Ingress chỉ là cấu hình; Deployment này mới là proxy đọc nó."
            }
          ],
          hints: [
            {
              label: "Request luôn trả 404",
              body: "Kiểm tra đã đặt <code>ingressClassName: nginx</code> và <code>kubectl get ingressclass</code> có liệt kê. Gửi <code>-H \"Host: demo.local\"</code>; thiếu nó không rule nào khớp."
            },
            {
              label: "'failed calling webhook' khi apply",
              body: "Admission webhook chưa sẵn sàng. Chờ rollout status ở phần setup xong rồi apply lại."
            },
            {
              label: "serve_hostname không chạy được trên máy bạn",
              body: "Dùng agnhost thay thế: <code>kubectl create deployment foo --image=registry.k8s.io/e2e-test-images/agnhost:2.39 -- /agnhost serve-hostname</code>. Nó cũng trả lời ở 9376."
            }
          ]
        },
        {
          title: "ConfigMap, Secret và Namespace",
          goal: "Đưa config vào Deployment, hiểu vì sao cần restart, giải mã Secret.",
          explore: [
            {
              text: "Tạo namespace chứa ConfigMap và Secret. Rồi đọc ConfigMap mà không có -n.",
              note: "NotFound: không có -n thì bạn đang ở namespace default."
            },
            {
              text: "Chạy app in GREETING mỗi 5 giây, với ConfigMap được inject làm env var.",
              note: "set env đổi template, nên Pod mới đọc ConfigMap."
            },
            {
              text: "Đổi ConfigMap rồi đọc log lần nữa.",
              predict: {
                ask: "ConfigMap giờ là bonjour. Pod đang chạy in gì?",
                answer: "Vẫn hello. Env var được copy lúc container start; chỉ Pod mới thấy thay đổi."
              }
            },
            {
              text: "Restart Deployment rồi kiểm tra lại.",
              note: "rollout restart đổi template, nên Pod mới in bonjour."
            },
            {
              text: "Đọc ngược lại Secret.",
              predict: {
                ask: "Password có được lưu mã hóa không?",
                answer: "Không. Nó chỉ là base64; ai đọc được Secret đều giải mã được."
              }
            },
            {
              text: "Dọn sạch mọi thứ một lần.",
              note: "Xoá namespace là xoá mọi thứ bên trong."
            }
          ],
          hints: [
            {
              label: "Secret nên dùng dạng env var hay file?",
              body: "Cả hai đều được: <code>env.valueFrom.secretKeyRef</code> hoặc volume <code>secret</code>. File xoay vòng không cần restart và ít lọt vào log hơn."
            }
          ]
        }
      ],
      refs: [
        {
          desc: "Rolling update, maxSurge, history, rollback."
        },
        {
          desc: "Loại Service, port và DNS name."
        },
        {
          desc: "Checklist chính thức khi Service không trả lời."
        },
        {
          desc: "Rule Ingress, class và Gateway API."
        }
      ],
      qa: [
        {
          q: "Từ kubectl apply một Deployment đến container chạy, chuyện gì xảy ra?",
          a: "API server lưu vào etcd. Controller tạo ReplicaSet, rồi Pod. Scheduler chọn node; kubelet pull image và start container."
        },
        {
          q: "Vì sao không tạo Pod trực tiếp?",
          a: "Pod trần không có owner: bị xoá hoặc node chết thì không ai tạo lại. Deployment thêm self-healing, rolling update và rollback chỉ với vài dòng YAML."
        },
        {
          q: "maxSurge và maxUnavailable đánh đổi thế nào?",
          a: "maxSurge cho thêm Pod: rollout nhanh hơn, tốn thêm capacity tạm thời. maxUnavailable cho phép thiếu Pod: rẻ hơn nhưng giảm capacity phục vụ. Pod cũ chỉ mất khi Pod mới Ready."
        },
        {
          q: "Service từ chối kết nối nhưng Pod khỏe. Debug thế nào?",
          a: "Kiểm tra endpoints. Rỗng: selector không khớp Pod Ready nào. Không rỗng: lệch port (targetPort so với port process lắng nghe) hoặc app bind 127.0.0.1."
        },
        {
          q: "Ingress và ingress controller khác nhau thế nào?",
          a: "Ingress là object chứa luật định tuyến. Controller (ingress-nginx, Traefik) là chương trình riêng, theo dõi Ingress và cấu hình proxy thật. Không có controller thì không có định tuyến."
        },
        {
          q: "Kubernetes Secret có an toàn không?",
          a: "Tự nó thì không: giá trị chỉ là base64 và etcd lưu không mã hóa trừ khi cấu hình. Thêm RBAC, encryption at rest và thường là secret store bên ngoài."
        }
      ],
      checklist: [
        "Giải thích control loop không cần ghi chú",
        "Đối chiếu Pod trần và Pod của ReplicaSet",
        "Rollout, làm hỏng và hoàn tác một Deployment",
        "Tìm lỗi selector và port qua endpoints",
        "Tái hiện Ingress 404, 503 và 502",
        "Giải mã Secret và nêu biện pháp bảo vệ thật"
      ]
    },
    "infra-w10": {
      num: "Tuần 10",
      title: "Kubernetes căn bản",
      diagram: {
        caption: "Kiến trúc Kubernetes: control plane + worker node",
        intro: "Trước khi deploy bất cứ thứ gì, bạn cần mô hình tư duy về chính cluster. Kubernetes chia thành control plane (bộ não, quyết định cái gì nên chạy) và worker node (cơ bắp, thực sự chạy nó). Mọi lệnh kubectl đều đi tới API Server trên control plane. Phần còn lại của hệ thống phản ứng bằng cách reconcile trạng thái thực cho khớp với điều bạn khai báo. Mô hình declarative này là khác biệt căn bản so với Docker Compose."
      },
      subtitle: "Pod, Deployment, Service và health probe",
      tagLabels: ["Cloud/K8s", "~10 giờ"],
      objectives: [
        "Giải thích Kubernetes giải quyết gì mà Compose không làm được",
        "Phân biệt Pod, ReplicaSet và Deployment",
        "Deploy, scale và expose app Spring Boot",
        "Cấu hình startup, readiness và liveness probe"
      ],
      story: "Server reboot để vá và API thanh toán biến mất. Sau đó, health check truy vấn database làm mọi instance restart cùng lúc khi database chớp nhẹ.",
      intuition: {
        analogy: "Như quản lý nhà hàng với kế hoạch nhân sự: ba phục vụ trên sàn. Một người về, người khác được gọi vào.",
        breaks: "Kubernetes chỉ chạy các check bạn viết. Liveness probe phụ thuộc database sẽ thay mọi phục vụ đang khỏe."
      },
      setup: {
        desc: "Mọi lab K8s Tuần 9b-13 chạy trên minikube. Cài công cụ một lần.",
        steps: [
          {
            text: "Cài minikube. Docker Desktop phải đang chạy."
          },
          {
            text: "Cài kubectl."
          },
          {
            text: "Cài Apache Bench để tạo tải ở Tuần 11."
          },
          {
            text: "Khởi động minikube và kiểm tra cluster đã chạy:"
          },
          {
            text: "Đóng gói starter app và build image Tuần 9 trong Docker của minikube. Bắt đầu từ thư mục gốc repository; không có lab kit thì chạy lệnh docker trong app của bạn."
          }
        ]
      },
      labs: [
        {
          title: "Deployment đầu tiên và self-healing",
          goal: "Viết Deployment, xem Kubernetes tạo gì, và xem nó tự chữa.",
          explore: [
            {
              text: "Đọc docs trước: Pod là gì? Vì sao có ReplicaSet và Deployment? 'Declarative' nghĩa là gì?",
              note: "Docs: kubernetes.io/docs/concepts/workloads/pods/ và .../controllers/deployment/. Khoảng 15 phút."
            },
            {
              text: "Viết Deployment tối thiểu với imagePullPolicy: Never (image nằm local). Chưa probe hay resources."
            },
            {
              text: "Apply Deployment và xem Pod khởi động.",
              note: "Pending, rồi ContainerCreating, rồi Running. Nếu kẹt, chạy kubectl describe pod."
            },
            {
              text: "Xem những gì được tạo: Deployment, ReplicaSet và Pod.",
              note: "Bạn chỉ đụng vào Deployment; phần còn lại tự động."
            },
            {
              text: "Xoá Pod thủ công và xem Kubernetes thay thế.",
              note: "ReplicaSet thấy 0 đang chạy nhưng cần 1, nên tạo mới.",
              predict: {
                ask: "Bạn xoá Pod duy nhất. Cái gì quay lại, và có phải cùng Pod không?",
                answer: "Một Pod mới với tên và IP mới. Cái cũ đã mất, kèm bộ nhớ và file local."
              }
            },
            {
              text: "Scale lên và quan sát. Rồi scale xuống."
            }
          ],
          hints: [
            {
              label: "Pod kẹt ở CrashLoopBackOff",
              body: "Chạy <code>kubectl logs POD</code>. Thường app lỗi khi khởi động, như thiếu biến DB. Sửa nhanh: spring.autoconfigure.exclude=org.springframework.boot.autoconfigure.jdbc.DataSourceAutoConfiguration. labs/starter không cần."
            }
          ]
        },
        {
          title: "Service: danh tính mạng ổn định",
          goal: "Viết Service ClusterIP và xem selector gắn nó với Pod ra sao.",
          explore: [
            {
              text: "Viết Service. Selector phải khớp label của Pod (app: banking-app)."
            },
            {
              text: "Apply và kiểm tra Endpoints liệt kê các Pod của bạn.",
              note: "Endpoints <none> nghĩa là selector không khớp Pod nào. So sánh --show-labels."
            },
            {
              text: "Dùng port-forwarding để truy cập Service từ laptop."
            },
            {
              text: "So sánh ClusterIP, NodePort và LoadBalancer. Khi nào dùng cái nào? Thử minikube tunnel.",
              note: "ClusterIP giữa các service; LoadBalancer hoặc Ingress cho traffic ngoài; NodePort hiếm khi dùng trực tiếp."
            }
          ]
        },
        {
          title: "Health probe: startup, readiness, liveness",
          goal: "Cấu hình cả ba probe, rồi tái hiện cascading restart.",
          explore: [
            {
              text: "Chạy Postgres trong cluster với tên postgres-svc. Thêm các biến môi trường này vào container spec rồi apply.",
              note: "SPRING_PROFILES_ACTIVE=db, SPRING_LIQUIBASE_ENABLED=\"false\", SPRING_DATASOURCE_URL=jdbc:postgresql://postgres-svc:5432/postgres. User và password lấy từ profile db của starter. YAML đầy đủ ở phần lời giải."
            },
            {
              text: "Thêm startup probe. Spring Boot có thể mất 30-60 giây để khởi động.",
              note: "Liveness bị tắt tới lần startup thành công đầu tiên."
            },
            {
              text: "Thêm readiness probe. Dừng database và xem Pod.",
              note: "Apply, rồi scale postgres về 0. Pod thành NotReady nhưng không restart. Khôi phục bằng --replicas=1."
            },
            {
              text: "Thêm liveness probe ở /actuator/health/liveness. Nó chỉ kiểm tra JVM, không kiểm tra DB.",
              note: "Actuator tách liveness khỏi readiness. Bật cả hai trong application.yml."
            },
            {
              text: "Tái hiện cascade: trỏ liveness vào /actuator/health (gồm DB). Dừng database.",
              note: "Mọi replica restart, fail lại và lặp. Sau đó chạy kubectl scale deployment postgres --replicas=1 và khôi phục path liveness.",
              predict: {
                ask: "Liveness gồm check DB và DB chết. Các replica sẽ ra sao?",
                answer: "Sau failureThreshold lần fail, tất cả restart gần như cùng lúc. Restart không giúp được; chúng kết thúc ở CrashLoopBackOff."
              }
            }
          ],
          hints: [
            {
              label: "Deployment YAML đầy đủ với ba probe",
              body: "Startup chạy trước; sau đó liveness và readiness tiếp quản. Ba lần liveness fail thì restart container. Readiness fail loại Pod khỏi endpoints mà không restart."
            }
          ]
        }
      ],
      refs: [
        {
          desc: "Rollout, scaling và rollback."
        },
        {
          desc: "Mọi loại probe kèm ví dụ."
        },
        {
          desc: "Spring Boot tách liveness và readiness thế nào."
        }
      ],
      qa: [
        {
          q: "Kubernetes cho bạn gì mà Docker Compose không có?",
          a: "Reconciliation liên tục trên nhiều node: reschedule, rolling update, rollback, địa chỉ Service ổn định. Compose đơn giản hơn và đủ cho local. Kubernetes đổi lại độ phức tạp vận hành."
        },
        {
          q: "Pod, ReplicaSet, Deployment liên hệ thế nào?",
          a: "Pod chạy container, ReplicaSet giữ N Pod sống, Deployment quản lý ReplicaSet để rolling update và rollback. Hãy sửa Deployment. Pod trần không được tạo lại."
        },
        {
          q: "Readiness probe khác liveness probe ra sao?",
          a: "Readiness fail loại Pod khỏi Service endpoints; liveness fail restart container. Chỉ dùng liveness cho trạng thái mà restart sửa được."
        },
        {
          q: "Vì sao liveness không nên kiểm tra database?",
          a: "Restart không sửa được dependency bên ngoài, nên mọi replica restart cùng lúc và mất warm cache. Giữ liveness chỉ về process. Đặt database vào readiness cũng có đánh đổi."
        },
        {
          q: "Vì sao dùng startup probe thay vì initialDelaySeconds thật lớn?",
          a: "Startup probe giữ liveness và readiness lại tới khi nó thành công một lần. initialDelaySeconds dài là đoán cố định: ngắn thì lặp restart, dài thì phí thời gian."
        }
      ],
      checklist: [
        "Giải thích Pod, ReplicaSet, Deployment từ trí nhớ",
        "Apply Deployment và tìm ReplicaSet của nó",
        "Xoá Pod và thấy Pod thay thế",
        "Xác nhận Service endpoints liệt kê IP Pod",
        "Cấu hình đủ ba probe",
        "Tái hiện liveness cascading restart"
      ]
    },
    "infra-w11": {
      num: "Tuần 11",
      title: "Resources, QoS & Autoscaling",
      diagram: {
        caption: "Các loại probe của K8s: nền tảng cấu hình ở Tuần 10, ảnh hưởng trực tiếp tới hành vi resource",
        intro: "Ba loại probe ở Tuần 10 tương tác trực tiếp với cấu hình resource và autoscaling. Liveness probe có timeout ngắn hơn GC pause sẽ restart pod khoẻ mạnh. Readiness probe chậm làm pod mới scale ra phục vụ traffic muộn. Sơ đồ dưới để tham khảo: hãy chắc bạn hiểu hành động khi lỗi của từng probe trước khi sang định cỡ resource và HPA."
      },
      subtitle: "Định cỡ service đúng, chẩn đoán OOMKill, cấu hình HPA",
      tagLabels: ["Cloud/K8s", "~10 giờ"],
      objectives: [
        "Chẩn đoán OOMKill và tính ngân sách memory cho JVM",
        "Giải thích requests, limits và QoS class",
        "Cấu hình HPA và xem nó scale dưới tải",
        "Giải thích vì sao HPA theo CPU hỏng với service I/O-bound"
      ],
      story: "Một service restart mỗi ngày và log đứt giữa chừng. Sau đó traffic gấp ba; autoscaler thấy 15% CPU trong khi mọi request chờ connection database, và không thêm gì.",
      intuition: {
        analogy: "Requests là chỗ ngồi đặt trước; limits là cỡ hành lý. Autoscaling thêm toa khi đồng hồ bạn chọn báo chật.",
        breaks: "Vượt memory limit thì process bị kill; vượt CPU limit chỉ bị throttle. Thêm toa không sửa được đường ray đơn."
      },
      setup: {
        desc: "Chạy minikube với metrics-server (cần cho HPA), rồi build image v1 và v2.",
        steps: [
          {},
          {
            text: "Build v1 và v2 bằng Dockerfile Tuần 9, từ thư mục gốc repository. Không có lab kit? Chạy cùng lệnh trong app của bạn."
          },
          {
            text: "Đổi một thứ nhỏ, đóng gói lại và build v2:"
          }
        ]
      },
      labs: [
        {
          title: "OOMKill, requests vs limits, QoS",
          goal: "Tái hiện OOMKill, chẩn đoán, và đặt limit đúng.",
          explore: [
            {
              text: "Lấy Deployment Tuần 10 Lab 3. Đặt memory limit quá nhỏ và apply.",
              note: "Exit code 137 nghĩa là kernel Linux kill process, không phải Kubernetes.",
              predict: {
                ask: "Với limit 128Mi, log ứng dụng hiện gì khi container chết?",
                answer: "Thường không gì: SIGKILL làm log dừng. Bằng chứng nằm ở trạng thái Pod (OOMKilled, 137)."
              }
            },
            {
              text: "Tìm bằng chứng OOMKill trong mô tả Pod.",
              note: "Log ứng dụng im lặng; kubectl describe là nơi duy nhất."
            },
            {
              text: "Tính memory limit đúng. Heap không phải thứ duy nhất tiêu memory.",
              note: "75% của 512 MB chỉ còn 128 MB cho Metaspace, thread và buffer: quá chật. Thử 768 MB, kiểm chứng bằng kubectl top pod."
            },
            {
              text: "Đặt requests = limits và quan sát QoS class.",
              note: "Production: Guaranteed. Thứ tự evict: BestEffort, Burstable, Guaranteed."
            },
            {
              text: "Full GC pause đóng băng HTTP server. Nếu liveness timeoutSeconds ngắn hơn, Pod khỏe bị giết. Cách sửa?",
              note: "Đặt timeoutSeconds bằng 2 lần GC pause tệ nhất (log Tuần 5), hoặc chuyển sang ZGC."
            }
          ],
          hints: [
            {
              label: "Công thức memory limit cho service Spring Boot",
              body: "limit = heap mong muốn / 0.75. Heap 512 MB: 682 MB, làm tròn 768 MB. Kiểm chứng bằng kubectl top pod dưới tải. Tránh limit dưới 384 MB khi dùng Hibernate và pool."
            }
          ]
        },
        {
          title: "HPA: horizontal pod autoscaling",
          goal: "Scale dưới tải, rồi thấy vì sao CPU thường là metric sai.",
          explore: [
            {
              text: "Tạo HPA ở 50% CPU. Expose service bằng minikube tunnel và tạo tải.",
              note: "Chạy load generator ở terminal khác. Xem TARGETS; trên 50% HPA thêm Pod."
            },
            {
              text: "Dừng tải. Bao lâu thì Pod scale xuống?",
              note: "Cửa sổ này tránh dao động sau các đợt tăng ngắn.",
              predict: {
                ask: "Tải dừng. Pod thừa có biến mất trong vài giây không?",
                answer: "Không. Scale-down chờ cửa sổ ổn định 300 giây. Scale-up nhanh hơn nhiều theo thiết kế."
              }
            },
            {
              text: "Service chờ connection DB gần như không dùng CPU. Tìm hiểu KEDA: scale theo hikaricp_connections_pending hoặc kafka_consumer_lag.",
              note: "Với service I/O-bound hãy scale theo queue depth, connection chờ hoặc lag. Hãy expose đúng metric Micrometer."
            },
            {
              text: "Khi scale-up, kiểm tra Pod mới có nhận request trước khi Ready không.",
              note: "Nó chỉ vào Service sau khi readiness pass. Probe chậm làm trễ hỗ trợ."
            }
          ],
          hints: [
            {
              label: "HPA và JVM warm-up",
              body: "Pod JVM mới chạy chậm hơn 30-60 giây (JIT, cache, pool). Thêm preStop sleep 3-5 giây để drain connection, và đặt minReplicas để giữ Pod đã warm."
            }
          ]
        }
      ],
      refs: [
        {
          desc: "Requests, limits và QoS class."
        },
        {
          desc: "Cấu hình HPA, metric và hành vi."
        },
        {
          desc: "Scale theo Kafka lag hoặc queue depth."
        }
      ],
      qa: [
        {
          q: "Requests khác limits thế nào?",
          a: "Requests là phần scheduler dành riêng; limits là trần lúc chạy. Vượt memory: bị OOM-kill. Vượt CPU: bị throttle. Requests thấp xếp dày nhưng dễ bị evict; requests cao tốn dung lượng."
        },
        {
          q: "QoS Guaranteed có luôn đúng không?",
          a: "Guaranteed (requests = limits) dễ đoán nhất và bị evict sau cùng, nhưng không burst được và giữ nhiều hơn. Nhiều team đặt memory request = limit và nới CPU, khiến Pod thành Burstable."
        },
        {
          q: "Nhận ra OOMKill bằng cách nào?",
          a: "kubectl describe pod hiện Last State Terminated, OOMKilled, exit code 137. Log app thường im vì SIGKILL. Java OutOfMemoryError khác: chính JVM báo."
        },
        {
          q: "Vì sao HPA theo CPU có thể thất bại với service Java?",
          a: "Service I/O-bound nghẽn ở connection hoặc thread trong khi CPU thấp. JIT lúc khởi động cũng gây hiểu lầm. Metric tùy chỉnh (queue depth, consumer lag) bám tải tốt hơn nhưng cần pipeline metrics."
        },
        {
          q: "Vì sao HPA scale-down chậm?",
          a: "Cửa sổ ổn định 300 giây lấy khuyến nghị cao nhất, tránh dao động khi tải gồ ghề. Bạn trả tiền Pod thừa vài phút."
        }
      ],
      checklist: [
        "Tái hiện OOMKill và thấy exit code 137",
        "Tính memory limit gồm heap cộng overhead",
        "Giải thích vì sao Guaranteed QoS hợp production",
        "Giải thích tương tác GC pause và liveness",
        "Xem HPA scale up dưới tải",
        "Giải thích vì sao CPU gây hiểu lầm với service DB-bound"
      ]
    },
    "infra-w12": {
      num: "Tuần 12",
      title: "Deployment Strategies & DB Migration",
      subtitle: "Rolling, blue-green, canary, và migration nào được phép",
      tagLabels: ["Cloud/K8s", "~6 giờ"],
      objectives: [
        "So sánh đánh đổi của rolling, blue-green và canary",
        "Giải thích vì sao rolling update giới hạn migration an toàn",
        "Đổi tên cột an toàn bằng expand-contract",
        "Chuyển traffic blue-green bằng Service selector"
      ],
      story: "Một bản release đổi tên cột. Pod cũ vẫn phục vụ trong rolling update, và mọi query của chúng đều fail. Team rollback, nhưng migration đã chạy rồi.",
      intuition: {
        analogy: "Thay một cây cầu đang dùng: rolling thay từng tấm ván, blue-green xây cầu thứ hai, canary cho vài xe thử trước.",
        breaks: "Cả hai cầu chung một bờ sông, là database. Kéo biển báo về chỉ khôi phục code, không khôi phục schema."
      },
      labs: [
        {
          title: "Strategy và DB migration",
          goal: "Xem deployment strategy giới hạn migration an toàn ra sao.",
          explore: [
            {
              text: "Deploy V1 (YAML Tuần 10 Lab 3, image my-banking-app:v1), rồi rollout sang V2 và xem phần chồng lấn.",
              note: "V1 và V2 chung một database. Migration lúc V2 khởi động không được làm hỏng SQL của V1.",
              predict: {
                ask: "Trong rolling update, một user có thể nhận response V1 rồi V2 không?",
                answer: "Có. Pod Ready của cả hai phiên bản dùng chung Service, nên API và schema phải chịu được cả hai."
              }
            },
            {
              text: "Vạch các pha expand-contract để đổi tên cột txn_status thành status.",
              note: "Expand: thêm status, V2 ghi cả hai. Contract, khi V1 đã hết: chuyển dữ liệu, drop txn_status."
            },
            {
              text: "Mô phỏng blue-green: copy deployment.yaml hai lần thành banking-app-blue (v1) và banking-app-green (v2). Thêm slot: blue hoặc green vào selector.matchLabels và template labels.",
              note: "Rollback là patch selector về lại. Hai slot chung một database, nên giữ migration kiểu expand-contract. Cái giá: gấp đôi hạ tầng.",
              predict: {
                ask: "Bạn đổi selector từ blue sang green. Pod blue ra sao?",
                answer: "Không gì: chúng vẫn chạy, chỉ nằm ngoài Service endpoints. Nhờ vậy chuyển về nhanh."
              }
            },
            {
              text: "Rolling hay blue-green? (a) thêm cột nullable, (b) đổi tên cột, (c) VARCHAR sang TEXT, (d) CREATE INDEX CONCURRENTLY, (e) drop bảng.",
              note: "(a) Rolling. (b) Expand-contract. (c) Thường an toàn ở Postgres. (d) Rolling. (e) Chỉ ở bước contract, trong release sau."
            }
          ],
          hints: [
            {
              label: "Liquibase và rolling deploy",
              body: "Liquibase lấy lock trong DATABASECHANGELOCK. Một Pod migrate trong khi các Pod khác chờ, rồi bỏ qua. Nên migration có hiệu lực trước khi rollout xong; hãy thiết kế cho điều đó."
            }
          ]
        }
      ],
      refs: [
        {
          desc: "Hướng dẫn chuẩn về đổi schema an toàn khi đang chạy."
        },
        {
          desc: "Bài gốc về blue-green, ngắn và chính xác."
        },
        {
          desc: "Rolling update, strategy và rollback."
        }
      ],
      qa: [
        {
          q: "Rolling, blue-green, canary: chọn thế nào?",
          a: "Rolling là mặc định rẻ nhưng chạy hai phiên bản cùng lúc. Blue-green chuyển toàn bộ traffic với rollback nhanh, đổi lại gấp đôi capacity. Canary giới hạn phạm vi ảnh hưởng nhưng cần chia traffic và metric tốt."
        },
        {
          q: "Vì sao rolling deployment ràng buộc migration?",
          a: "Code cũ và mới dùng chung một schema cùng lúc, nên mọi thay đổi phải chạy với cả hai. Thay đổi additive thì được; rename và drop thì không cho tới khi không ai dùng dạng cũ."
        },
        {
          q: "Expand-contract là gì?",
          a: "Thêm cấu trúc mới, giữ cái cũ, chuyển code và dữ liệu sang, chỉ xoá cái cũ khi không phiên bản nào đang chạy hay rollback cần nó. An toàn, nhưng cần vài release."
        },
        {
          q: "Blue-green có làm migration phá huỷ trở nên an toàn không?",
          a: "Không với database dùng chung: drop hoặc rename làm hỏng bên còn dùng dạng cũ, kể cả đích rollback. Dùng expand-contract hoặc maintenance window."
        },
        {
          q: "Có nên chạy migration lúc ứng dụng khởi động không?",
          a: "Đơn giản, và lock của Liquibase chặn chạy đồng thời, nhưng migration dài làm trễ khởi động và làm probe fail. Job riêng trước rollout kiểm soát tốt hơn, đổi lại thêm một bước pipeline."
        }
      ],
      checklist: [
        "Quan sát phần chồng lấn rolling bằng kubectl get pods -w",
        "Áp expand-contract cho việc đổi tên cột",
        "Mô phỏng blue-green bằng Service selector",
        "Phân loại đúng năm loại migration",
        "Giải thích vì sao database dùng chung giới hạn blue-green"
      ]
    },
    "infra-w13": {
      num: "Tuần 13",
      title: "GitOps, CI/CD & GC ở Production",
      subtitle: "Hiểu pipeline deploy và tune GC cho container",
      tagLabels: ["Cloud/K8s", "~6 giờ · Tuỳ chọn"],
      objectives: [
        "Lần theo một deploy từ code push tới Pod chạy",
        "Giải thích vì sao tag :latest phá GitOps",
        "Quan sát Argo CD sync, drift và self-heal",
        "Rollback bằng git revert và đặt secret an toàn"
      ],
      story: "Hotfix lúc 23:00 được đẩy bằng helm upgrade từ laptop. Hai tuần sau pipeline âm thầm xoá nó, vì Git chưa từng có. Thử pipeline bên dưới.",
      intuition: {
        analogy: "Git là bản thiết kế; Argo CD là thanh tra ghé thăm vài phút một lần. Muốn đổi? Sửa bản thiết kế, đừng sửa bức tường.",
        breaks: "Secret không thể nằm trong Git dưới dạng plain text. Và Synced chỉ nghĩa là khớp bản thiết kế, không phải đang chạy được."
      },
      terms: [
        {
          def: "Desired state nằm trong Git; một agent áp dụng nó. Git history là audit log và rollback."
        },
        {
          def: "Resource của Argo CD: giữ path X của repo Y được áp dụng vào cluster C."
        },
        {
          def: "Sync: live có bằng Git không? Health: có chạy được không? Hai thứ độc lập."
        },
        {
          def: "Drift là thay đổi live không có trong Git. Có selfHeal, Argo CD hoàn nguyên nó."
        },
        {
          def: "Application gốc có thư mục chứa các Application khác. Bootstrap bằng một lần apply."
        },
        {
          def: "Push: CI giữ credential cluster. Pull: agent trong cluster tự lấy Git."
        },
        {
          def: "Giữ secret ngoài Git thuần: giá trị đã mã hóa, hoặc tham chiếu tới Vault."
        }
      ],
      labs: [
        {
          title: "Mô hình tư duy GitOps: Jenkins, ArgoCD, Helm",
          goal: "Hiểu vì sao một PR sửa file values là một lần deploy production.",
          explore: [
            {
              text: "Lần theo pipeline deploy của ngân hàng bạn. Gán mỗi bước cho người sở hữu.",
              note: "Bạn sở hữu code và test. Sản phẩm deploy của bạn là một PR vào file values."
            },
            {
              text: "Giải thích vì sao :latest nguy hiểm trong pipeline GitOps.",
              note: "Không truy được phiên bản đang chạy, mỗi lần push deploy mù, và rollback vô nghĩa. Tag bằng commit SHA hoặc version."
            },
            {
              text: "ArgoCD có thể quay về image tag trước. Nó không hoàn tác được gì?",
              note: "Migration Liquibase đã chạy. V1 có thể hỏng với cột NOT NULL mới. Fix forward; expand-contract là kế hoạch rollback."
            },
            {
              text: "Tuỳ chọn: mở một app non-production trong ArgoCD của ngân hàng. Tìm repo, file values, sync status và history. Chỉ đọc.",
              note: "Tuỳ chọn, phụ thuộc quyền truy cập. Gắn mô hình với hệ thống thật."
            }
          ],
          hints: [
            {
              label: "Sync policy của ArgoCD",
              body: "Auto-sync áp dụng thay đổi Git ngay (dev, staging). Manual sync cần người duyệt trên ArgoCD UI, phổ biến ở production."
            }
          ]
        },
        {
          title: "JVM và GC trong Kubernetes",
          goal: "Biết JVM flag nào quan trọng và GC ảnh hưởng probe ra sao.",
          explore: [
            {
              text: "Xem lại các JVM flag chuẩn cho service Spring Boot trong container. Hiểu từng cái.",
              note: "UseContainerSupport đọc giới hạn cgroup. MaxRAMPercentage=75 định cỡ heap. ZGC pause thấp. HeapDumpOnOutOfMemoryError lưu dump khi OOM. networkaddress.cache.ttl=30 tránh DNS cũ."
            },
            {
              text: "G1 Full GC có thể pause hàng trăm mili giây; ZGC dưới một mili giây. Điều này đổi liveness timeoutSeconds thế nào?",
              note: "G1: ít nhất 2 giây. ZGC: 1 giây là đủ. Probe đơn giản hơn."
            },
            {
              text: "Tìm hiểu VPA. Nó khác HPA thế nào? Khi nào dùng cái nào?",
              note: "HPA thêm Pod; VPA đổi cỡ requests. Bắt đầu VPA ở chế độ recommendation."
            }
          ]
        },
        {
          title: "Bootstrap Argo CD và xem nó chống drift",
          goal: "Deploy qua Git, tạo drift bằng tay, xem self-heal đổi gì.",
          setup: {
            desc: "Cần minikube, git và tài khoản GitHub hoặc GitLab. Tạo repo public gitops-lab và clone.",
            steps: [
              {
                text: "Cài Argo CD và chờ API server:"
              },
              {
                text: "UI tuỳ chọn: in mật khẩu admin, port-forward, mở https://localhost:8443 (user admin)."
              }
            ]
          },
          explore: [
            {
              text: "Trong bản clone, tạo <code>k8s/deployment.yaml</code> với nội dung này. Commit và push."
            },
            {
              text: "Lưu Application này thành <code>app.yaml</code> ngoài repo, đặt repo URL của bạn, rồi <code>kubectl apply</code>. Đây là lần apply cuối cho app này."
            },
            {
              text: "Kiểm tra Argo CD đã deploy.",
              note: "Kỳ vọng Synced và Healthy trong vòng một phút."
            },
            {
              text: "Đổi <code>replicas: 2</code> thành <code>3</code> trong Git. Commit, push, xem Deployment.",
              predict: {
                ask: "Bao lâu thì chạy 3 replica, và cái gì kích hoạt?",
                answer: "Tới ~3 phút: Argo CD poll Git. Webhook làm nó tức thì. Ép kiểm tra bằng <code>kubectl -n argocd annotate application web argocd.argoproj.io/refresh=normal</code>."
              }
            },
            {
              text: "Scale Deployment bằng tay khi selfHeal vẫn là false.",
              predict: {
                ask: "Argo CD có đưa replicas về 3 không?",
                answer: "Không. App thành OutOfSync, nhưng automated sync chỉ hành động với commit mới. Drift ở lại tới khi sync."
              }
            },
            {
              text: "Bật selfHeal và tạo lại cùng drift.",
              note: "Replicas bật về trong vài giây, điều này cũng hoàn nguyên fix khẩn cấp. Có HPA thì bỏ replicas khỏi manifest."
            },
            {
              text: "Rollback kiểu GitOps: revert commit replicas và push.",
              note: "Commit mới khôi phục replicas: 2. History giữ cả thay đổi lẫn revert. Nút Rollback trên UI bị từ chối khi bật auto-sync."
            },
            {
              text: "Mở rộng: chuyển app.yaml vào repo thành <code>apps/web.yaml</code>, push, rồi apply Application gốc này.",
              note: "Bootstrap giờ là hai lệnh: cài Argo CD, apply root.yaml."
            }
          ],
          hints: [
            {
              label: "Application kẹt ở Unknown hoặc ComparisonError",
              body: "Argo CD không đọc được repo. Kiểm tra chính tả repoURL, repo có public không, và path khớp tên thư mục. <code>kubectl -n argocd describe application web</code> hiện lỗi."
            },
            {
              label: "Lệnh cài trông khác",
              body: "Trang Getting Started của Argo CD là nguồn chuẩn cho lệnh cài của phiên bản bạn."
            }
          ]
        }
      ],
      refs: [
        {
          desc: "Đọc Getting Started và Core Concepts."
        },
        {
          desc: "Định cỡ resource theo thời gian."
        },
        {
          desc: "Auto-sync, prune, selfHeal, và vì sao rollback bị chặn."
        },
        {
          desc: "App-of-apps và ApplicationSet."
        }
      ],
      qa: [
        {
          q: "GitOps cho bạn gì hơn pipeline chạy helm upgrade?",
          a: "Git là audit log và rollback, CI không giữ credential cluster, và drift được phát hiện sau deploy. Đổi lại thêm một hệ thống và kỷ luật mọi thay đổi đều qua Git."
        },
        {
          q: "Argo CD báo Synced nhưng Degraded. Nghĩa là gì?",
          a: "Sync là live có bằng Git không; health là có chạy không. Git mô tả trạng thái hỏng, như ImagePullBackOff. Sửa bằng commit mới, không phải sync lại."
        },
        {
          q: "Drift là gì, và có nên bật self-heal ở production?",
          a: "Drift là thay đổi live không có trong Git. Self-heal đảm bảo Git là sự thật nhưng hoàn nguyên fix khẩn cấp trừ khi đường Git nhanh. Nhiều team bật nó và làm PR hotfix nhanh."
        },
        {
          q: "Rollback với GitOps thế nào, và cái gì còn lại?",
          a: "git revert, rồi Argo CD sync. Rollback có sẵn cần tắt auto-sync và lệch khỏi Git. Không cái nào hoàn tác migration hay dữ liệu, nên migration phải tương thích ngược."
        },
        {
          q: "Bootstrap cluster mới bằng Argo CD thế nào?",
          a: "Cài Argo CD, rồi apply một Application gốc trỏ tới thư mục các Application: app-of-apps. ApplicationSet có thể sinh các con. Sau hai lệnh, mọi thứ đến từ Git."
        },
        {
          q: "Secret nằm đâu nếu mọi thứ ở trong Git?",
          a: "Không bao giờ dưới dạng Secret YAML thuần. Dùng Sealed Secrets (giá trị mã hóa), External Secrets Operator (tham chiếu tới Vault), hoặc SOPS. Đánh đổi: khóa nằm đâu và ai xoay vòng."
        },
        {
          q: "HPA và Git cùng đặt replicas. Chuyện gì hỏng?",
          a: "HPA scale lên 8, Argo CD reset về 3, và chúng giằng co. Bỏ replicas khỏi manifest, hoặc ignoreDifferences trên /spec/replicas. Mỗi field cần một chủ."
        }
      ],
      checklist: [
        "Lần theo một deploy từ code push tới Pod",
        "Giải thích vì sao :latest phá GitOps",
        "Nối lựa chọn GC với liveness timeout",
        "Deploy app bằng Argo CD từ repo của bạn",
        "Tạo drift khi selfHeal tắt và bật",
        "Rollback bằng git revert; nêu hai cách giữ secret"
      ]
    }
  }
}
