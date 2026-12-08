document.addEventListener("DOMContentLoaded", () => {
    // 1. NAVEGACIÓN Y BARRA DE PROGRESO
    const navTabs = document.querySelectorAll(".nav-tab");
    const stageViews = document.querySelectorAll(".stage-view");
    const progressBar = document.getElementById("reading-progress");
    const progressMap = { aprender: "33%", practicar: "66%", evaluar: "100%" };

    function switchStage(stageName) {
        navTabs.forEach((tab) => tab.classList.remove("active"));
        stageViews.forEach((view) => view.classList.remove("active"));

        const activeTab = document.querySelector(`.nav-tab[data-stage="${stageName}"]`);
        const activeView = document.getElementById(`stage-${stageName}`);

        if (activeTab && activeView) {
            activeTab.classList.add("active");
            activeView.classList.add("active");
            if (progressBar) {
                progressBar.style.width = progressMap[stageName] || "33%";
            }
            window.scrollTo({ top: 0, behavior: "smooth" });

            if (stageName === "practicar" && typeof resizeThreeJS === "function") {
                setTimeout(resizeThreeJS, 60);
            }
        }
    }

    navTabs.forEach((tab) => {
        tab.addEventListener("click", () => switchStage(tab.dataset.stage));
    });

    document.querySelectorAll(".next-stage-btn").forEach((btn) => {
        btn.addEventListener("click", () => switchStage(btn.dataset.next));
    });

    // 2. ACCESIBILIDAD (TEMA, FUENTE, VOZ)
    const btnTheme = document.getElementById("btn-theme");
    if (btnTheme) {
        btnTheme.addEventListener("click", () => {
            document.body.classList.toggle("light-mode");
            const isLight = document.body.classList.contains("light-mode");
            btnTheme.textContent = isLight ? "🌙 Modo Oscuro" : "☀️ Modo Claro";
        });
    }

    let fontScale = 100;
    const btnFontInc = document.getElementById("btn-font-inc");
    const btnFontDec = document.getElementById("btn-font-dec");
    if (btnFontInc) {
        btnFontInc.addEventListener("click", () => {
            if (fontScale < 130) {
                fontScale += 10;
                document.body.style.fontSize = fontScale + "%";
            }
        });
    }
    if (btnFontDec) {
        btnFontDec.addEventListener("click", () => {
            if (fontScale > 85) {
                fontScale -= 10;
                document.body.style.fontSize = fontScale + "%";
            }
        });
    }

    const btnTts = document.getElementById("btn-tts");
    if (btnTts) {
        btnTts.addEventListener("click", () => {
            if ("speechSynthesis" in window) {
                window.speechSynthesis.cancel();
                const currentStage = document.querySelector(".stage-view.active");
                if (currentStage) {
                    const speech = new SpeechSynthesisUtterance(currentStage.innerText);
                    speech.lang = "es-ES";
                    window.speechSynthesis.speak(speech);
                }
            }
        });
    }

    // 3. BUSCADOR DE ATAJOS DE TECLADO
    const searchInput = document.getElementById("shortcut-search");
    const shortcutItems = document.querySelectorAll(".shortcut-item");
    if (searchInput) {
        searchInput.addEventListener("input", (e) => {
            const term = e.target.value.toLowerCase().trim();
            shortcutItems.forEach((item) => {
                item.style.display = item.textContent.toLowerCase().includes(term) ? "flex" : "none";
            });
        });
    }

    // 4. MOTOR 3D CON THREE.JS
    const container3D = document.getElementById("threejs-container");
    const simShape = document.getElementById("sim-shape");
    const simHud = document.getElementById("sim-hud");
    const rngMove = document.getElementById("rng-move");
    const rngRot = document.getElementById("rng-rot");
    const rngScale = document.getElementById("rng-scale");
    const lblMove = document.getElementById("lbl-move");
    const lblRot = document.getElementById("lbl-rot");
    const lblScale = document.getElementById("lbl-scale");
    const axisChips = document.querySelectorAll(".axis-chip");
    const chkAutoRotate = document.getElementById("chk-autorotate");
    const btnWireframe = document.getElementById("btn-wireframe");
    const btnSimReset = document.getElementById("btn-sim-reset");

    let scene, camera, renderer, currentMesh;
    let isWireframe = false;
    let currentAxis = "X";
    let isDragging = false;
    let prevMouse = { x: 0, y: 0 };
    let cameraAngle = { theta: 0.65, phi: 0.45 };
    let autoSpinAngle = 0;

    const shapeNamesMap = {
        cube: "Cubo",
        sphere: "Esfera UV",
        torus: "Toroide",
        cone: "Cono",
        cylinder: "Cilindro",
        icosahedron: "Icosaedro"
    };

    function updateCameraOrbit() {
        if (!camera) return;
        const radius = 7.4;
        camera.position.x = radius * Math.sin(cameraAngle.theta) * Math.cos(cameraAngle.phi);
        camera.position.y = radius * Math.sin(cameraAngle.phi);
        camera.position.z = radius * Math.cos(cameraAngle.theta) * Math.cos(cameraAngle.phi);
        camera.lookAt(0, 0, 0);
    }

    function applyTransforms3D() {
        if (!simShape || !rngMove || !rngRot || !rngScale) return;

        const shapeKey = simShape.value;
        const moveVal = parseFloat(rngMove.value) || 0;
        const rotDeg = parseInt(rngRot.value, 10) || 0;
        const rotRad = (rotDeg * Math.PI) / 180;
        const scaleVal = (parseInt(rngScale.value, 10) || 100) / 100;

        if (lblMove) lblMove.textContent = moveVal.toFixed(1);
        if (lblRot) lblRot.textContent = `${rotDeg}°`;
        if (lblScale) lblScale.textContent = `${Math.round(scaleVal * 100)}%`;

        if (currentMesh) {
            currentMesh.position.set(0, 0, 0);
            if (currentAxis === "X") currentMesh.position.x = moveVal;
            if (currentAxis === "Y") currentMesh.position.z = moveVal;
            if (currentAxis === "Z") currentMesh.position.y = moveVal;

            currentMesh.rotation.set(0, 0, 0);
            if (currentAxis === "X") currentMesh.rotation.x = rotRad;
            if (currentAxis === "Y") currentMesh.rotation.z = rotRad;
            if (currentAxis === "Z") currentMesh.rotation.y = rotRad + autoSpinAngle;

            if (currentAxis !== "Z") {
                currentMesh.rotation.y += autoSpinAngle;
            }

            currentMesh.scale.set(scaleVal, scaleVal, scaleVal);
        }

        if (simHud) {
            const shapeLabel = shapeNamesMap[shapeKey] || "Cubo";
            simHud.textContent = `Figura: ${shapeLabel} | Eje ${currentAxis} | Pos: ${moveVal.toFixed(1)} | Rot: ${rotDeg}° | Escala: ${Math.round(scaleVal * 100)}%`;
        }

        if (renderer && scene && camera) {
            renderer.render(scene, camera);
        }
    }

    function createPrimitiveMesh(type) {
        if (!scene || !window.THREE) return;

        if (currentMesh) {
            scene.remove(currentMesh);
            currentMesh.geometry.dispose();
            currentMesh.material.dispose();
            currentMesh = null;
        }

        let geometry;
        switch (type) {
            case "sphere":
                geometry = new THREE.SphereGeometry(1.05, 24, 18);
                break;
            case "torus":
                geometry = new THREE.TorusGeometry(0.85, 0.32, 16, 36);
                break;
            case "cone":
                geometry = new THREE.ConeGeometry(0.95, 1.7, 24);
                break;
            case "cylinder":
                geometry = new THREE.CylinderGeometry(0.8, 0.8, 1.6, 24);
                break;
            case "icosahedron":
                geometry = new THREE.IcosahedronGeometry(1.1, 0);
                break;
            default:
                geometry = new THREE.BoxGeometry(1.35, 1.35, 1.35);
        }

        const material = new THREE.MeshStandardMaterial({
            color: 0xea7600,
            roughness: 0.35,
            metalness: 0.15,
            wireframe: isWireframe
        });

        currentMesh = new THREE.Mesh(geometry, material);

        const edges = new THREE.EdgesGeometry(geometry);
        const wireframeMesh = new THREE.LineSegments(
            edges,
            new THREE.LineBasicMaterial({ color: 0xffb703, transparent: true, opacity: 0.45 })
        );
        currentMesh.add(wireframeMesh);

        scene.add(currentMesh);
        applyTransforms3D();
    }

    function initThreeJS() {
        if (!window.THREE || !container3D) return;

        scene = new THREE.Scene();
        scene.background = new THREE.Color(0x14171f);

        const width = container3D.clientWidth || 600;
        const height = container3D.clientHeight || 420;

        camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
        updateCameraOrbit();

        renderer = new THREE.WebGLRenderer({ antialias: true });
        renderer.setSize(width, height);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        container3D.appendChild(renderer.domElement);

        const gridHelper = new THREE.GridHelper(10, 10, 0x475569, 0x262b38);
        scene.add(gridHelper);

        const axesHelper = new THREE.AxesHelper(1.8);
        scene.add(axesHelper);

        const ambientLight = new THREE.AmbientLight(0xffffff, 0.65);
        scene.add(ambientLight);

        const dirLight = new THREE.DirectionalLight(0xffffff, 0.95);
        dirLight.position.set(5, 8, 5);
        scene.add(dirLight);

        const backLight = new THREE.DirectionalLight(0x38bdf8, 0.4);
        backLight.position.set(-5, -3, -5);
        scene.add(backLight);

        createPrimitiveMesh(simShape ? simShape.value : "cube");
        animate3D();
    }

    function resizeThreeJS() {
        if (!renderer || !camera || !container3D) return;
        const w = container3D.clientWidth;
        const h = container3D.clientHeight;
        if (w > 0 && h > 0) {
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
            renderer.setSize(w, h);
            renderer.render(scene, camera);
        }
    }

    function animate3D() {
        requestAnimationFrame(animate3D);
        const pracStage = document.getElementById("stage-practicar");
        const isPracActive = pracStage && pracStage.classList.contains("active");

        if (isPracActive && currentMesh && chkAutoRotate && chkAutoRotate.checked) {
            autoSpinAngle += 0.012;
            applyTransforms3D();
        } else if (isPracActive && renderer && scene && camera) {
            renderer.render(scene, camera);
        }
    }

    if (container3D) {
        container3D.addEventListener("mousedown", (e) => {
            isDragging = true;
            prevMouse = { x: e.clientX, y: e.clientY };
        });

        window.addEventListener("mouseup", () => {
            isDragging = false;
        });

        window.addEventListener("mousemove", (e) => {
            if (!isDragging) return;
            const dx = e.clientX - prevMouse.x;
            const dy = e.clientY - prevMouse.y;
            cameraAngle.theta -= dx * 0.01;
            cameraAngle.phi = Math.max(0.1, Math.min(1.4, cameraAngle.phi + dy * 0.01));
            updateCameraOrbit();
            if (renderer && scene && camera) {
                renderer.render(scene, camera);
            }
            prevMouse = { x: e.clientX, y: e.clientY };
        });
    }

    window.addEventListener("resize", resizeThreeJS);

    axisChips.forEach((chip) => {
        chip.addEventListener("click", () => {
            axisChips.forEach((c) => c.classList.remove("active-x", "active-y", "active-z"));
            currentAxis = chip.dataset.axis;
            chip.classList.add(`active-${currentAxis.toLowerCase()}`);
            applyTransforms3D();
        });
    });

    if (btnWireframe) {
        btnWireframe.addEventListener("click", () => {
            isWireframe = !isWireframe;
            if (currentMesh && currentMesh.material) {
                currentMesh.material.wireframe = isWireframe;
                applyTransforms3D();
            }
        });
    }

    if (simShape) {
        simShape.addEventListener("change", (e) => createPrimitiveMesh(e.target.value));
    }
    if (rngMove) {
        rngMove.addEventListener("input", applyTransforms3D);
    }
    if (rngRot) {
        rngRot.addEventListener("input", () => {
            if (chkAutoRotate) chkAutoRotate.checked = false;
            autoSpinAngle = 0;
            applyTransforms3D();
        });
    }
    if (rngScale) {
        rngScale.addEventListener("input", applyTransforms3D);
    }
    if (chkAutoRotate) {
        chkAutoRotate.addEventListener("change", () => {
            if (!chkAutoRotate.checked) autoSpinAngle = 0;
            applyTransforms3D();
        });
    }

    if (btnSimReset) {
        btnSimReset.addEventListener("click", () => {
            if (rngMove) rngMove.value = 0;
            if (rngRot) rngRot.value = 0;
            if (rngScale) rngScale.value = 100;
            if (chkAutoRotate) chkAutoRotate.checked = true;
            autoSpinAngle = 0;
            cameraAngle = { theta: 0.65, phi: 0.45 };
            updateCameraOrbit();
            applyTransforms3D();
        });
    }

    initThreeJS();

    // 5. SIMULADOR DE TECLADO EN VIVO
    const keyDescriptions = {
        G: { title: "Tecla G — Mover (Grab)", desc: "Desplaza libremente el objeto seleccionado por los ejes X, Y o Z." },
        R: { title: "Tecla R — Rotar (Rotate)", desc: "Gira el objeto seleccionado alrededor de su punto de origen." },
        S: { title: "Tecla S — Escalar (Scale)", desc: "Aumenta o reduce el tamaño de la malla tridimensional." },
        E: { title: "Tecla E — Extruir (Extrude)", desc: "En Edit Mode, proyecta nueva geometría a partir de caras, aristas o vértices." },
        TAB: { title: "Tecla Tab — Cambiar Modo", desc: "Alterna rápidamente entre Object Mode (Modo Objeto) y Edit Mode (Modo Edición)." },
        X: { title: "Tecla X — Eliminar (Delete)", desc: "Abre el menú contextual para borrar objetos, vértices, aristas o caras." }
    };

    const keyFeedback = document.getElementById("key-feedback");
    const vKeys = document.querySelectorAll(".v-key");

    function triggerKeyAction(keyName) {
        const info = keyDescriptions[keyName];
        if (!info || !keyFeedback) return;

        vKeys.forEach((k) => k.classList.remove("pressed"));
        const targetBtn = document.querySelector(`.v-key[data-key="${keyName}"]`);
        if (targetBtn) {
            targetBtn.classList.add("pressed");
            setTimeout(() => targetBtn.classList.remove("pressed"), 300);
        }

        keyFeedback.innerHTML = `
            <span class="key-icon">⚡</span>
            <div>
                <h4>${info.title}</h4>
                <p>${info.desc}</p>
            </div>
        `;
    }

    vKeys.forEach((btn) => {
        btn.addEventListener("click", () => triggerKeyAction(btn.dataset.key));
    });

    document.addEventListener("keydown", (e) => {
        const pracStage = document.getElementById("stage-practicar");
        if (pracStage && pracStage.classList.contains("active")) {
            const pressed = e.key.toUpperCase();
            if (keyDescriptions[pressed]) {
                e.preventDefault();
                triggerKeyAction(pressed);
            }
        }
    });

    // 6. EVALUACIÓN CERTIFICADA (NOTA MÍNIMA 7.0)
    const questionsBank = [
        {
            q: "1. [Nivel Básico] ¿Qué tipo de software es Blender?",
            options: [
                "Una suite gratuita y de código abierto (Open Source) para modelado, animación y gráficos 3D",
                "Un editor exclusivo de fotografías 2D de pago",
                "Un sistema operativo para redes"
            ],
            correct: 0
        },
        {
            q: "2. [Nivel Básico] ¿Qué eje cartesiano representa la ALTURA (vertical) y se identifica con color azul en Blender?",
            options: ["Eje X (Rojo)", "Eje Y (Verde)", "Eje Z (Azul)"],
            correct: 2
        },
        {
            q: "3. [Nivel Básico] ¿Cuál es la función del panel Outliner (Esquematizador)?",
            options: [
                "Exportar archivos de audio",
                "Mostrar la lista jerárquica de colecciones, objetos, cámaras y luces de la escena",
                "Cambiar el idioma del teclado"
            ],
            correct: 1
        },
        {
            q: "4. [Nivel Básico] ¿Cómo se rota (orbita) la vista alrededor de un objeto usando el mouse?",
            options: [
                "Manteniendo presionada la rueda central del mouse (MMB) y moviendo",
                "Haciendo doble clic izquierdo",
                "Presionando clic derecho dos veces"
            ],
            correct: 0
        },
        {
            q: "5. [Nivel Intermedio] ¿Qué combinación de teclas permite agregar nuevas figuras primitivas (cubo, esfera, cilindro) a la escena?",
            options: ["Ctrl + C", "Shift + A", "Alt + F4"],
            correct: 1
        },
        {
            q: "6. [Nivel Intermedio] ¿Qué teclas rápidas ejecutan las tres transformaciones básicas Mover, Rotar y Escalar?",
            options: ["M, O, E", "G, R, S", "A, B, C"],
            correct: 1
        },
        {
            q: "7. [Nivel Intermedio] ¿Cuál es la diferencia entre Object Mode y Edit Mode (tecla Tab)?",
            options: [
                "Object Mode manipula el objeto entero; Edit Mode permite modificar vértices, aristas y caras",
                "Object Mode cambia el color de pantalla y Edit Mode guarda el archivo",
                "No existe ninguna diferencia entre ambos modos"
            ],
            correct: 0
        },
        {
            q: "8. [Nivel Intermedio] ¿Cuáles son los tres componentes geométricos básicos de toda malla poligonal (Mesh)?",
            options: [
                "Píxeles, capas y filtros",
                "Vértices, aristas y caras",
                "Fotogramas, pistas y nodos"
            ],
            correct: 1
        },
        {
            q: "9. [Nivel Avanzado] ¿Qué modificador no destructivo replica automáticamente la geometría de una pieza en los ejes X, Y o Z?",
            options: ["Mirror (Simetría)", "Decimate", "Wireframe"],
            correct: 0
        },
        {
            q: "10. [Nivel Avanzado] En el flujo de trabajo CAD y renderizado PBR, ¿qué tecla rápida genera el render final de la escena?",
            options: ["Tecla F1", "Tecla F12", "Tecla Esc"],
            correct: 1
        }
    ];

    const questionsContainer = document.getElementById("all-questions-container");
    const quizForm = document.getElementById("quiz-form");
    const resultPanel = document.getElementById("evaluation-result-panel");

    function renderAllQuestions() {
        if (!questionsContainer) return;
        questionsContainer.innerHTML = "";
        questionsBank.forEach((item, index) => {
            const card = document.createElement("div");
            card.className = "question-card";
            card.id = `q-card-${index}`;

            let optionsHTML = "";
            item.options.forEach((opt, optIdx) => {
                optionsHTML += `
                    <label class="option-item">
                        <input type="radio" name="question_${index}" value="${optIdx}">
                        <span>${opt}</span>
                    </label>
                `;
            });

            card.innerHTML = `
                <div class="question-title">${item.q}</div>
                <div class="options-group">${optionsHTML}</div>
            `;
            questionsContainer.appendChild(card);
        });
    }

    if (quizForm) {
        quizForm.addEventListener("submit", (e) => {
            e.preventDefault();

            const firstNameEl = document.getElementById("student-firstname");
            const lastNameEl = document.getElementById("student-lastname");
            const courseEl = document.getElementById("student-course");

            const firstName = firstNameEl ? firstNameEl.value.trim() : "";
            const lastName = lastNameEl ? lastNameEl.value.trim() : "";
            const course = courseEl ? courseEl.value.trim() : "";

            if (!firstName || !lastName || !course) {
                alert("Completa Nombre, Apellido y Curso antes de calificar.");
                if (firstNameEl) firstNameEl.focus();
                return;
            }

            for (let i = 0; i < questionsBank.length; i++) {
                const selected = document.querySelector(`input[name="question_${i}"]:checked`);
                if (!selected) {
                    alert(`Responde la pregunta ${i + 1} antes de finalizar.`);
                    const qCard = document.getElementById(`q-card-${i}`);
                    if (qCard) qCard.scrollIntoView({ behavior: "smooth" });
                    return;
                }
            }

            let correctCount = 0;
            const feedbackContainer = document.getElementById("wrong-answers-feedback");
            if (feedbackContainer) feedbackContainer.innerHTML = "";

            questionsBank.forEach((item, index) => {
                const selected = document.querySelector(`input[name="question_${index}"]:checked`);
                const selectedVal = selected ? parseInt(selected.value, 10) : -1;
                const card = document.getElementById(`q-card-${index}`);
                if (card) card.classList.remove("correct-q", "wrong-q");

                if (selectedVal === item.correct) {
                    correctCount++;
                    if (card) card.classList.add("correct-q");
                } else {
                    if (card) card.classList.add("wrong-q");
                    if (feedbackContainer) {
                        const fb = document.createElement("div");
                        fb.className = "fb-item";
                        fb.innerHTML = `<strong>Pregunta ${index + 1} incorrecta:</strong> Respuesta correcta: <em>"${item.options[item.correct]}"</em>.`;
                        feedbackContainer.appendChild(fb);
                    }
                }
            });

            const score = correctCount;
            const passed = score >= 7.0;
            const today = new Date().toLocaleDateString("es-EC", {
                year: "numeric",
                month: "long",
                day: "numeric"
            });

            const certDateLbl = document.getElementById("cert-date-lbl");
            const certStudentFullname = document.getElementById("cert-student-fullname");
            const certStudentCourseLbl = document.getElementById("cert-student-course-lbl");
            const scoreNumber = document.getElementById("score-number");
            const scoreDetails = document.getElementById("score-details");

            if (certDateLbl) certDateLbl.textContent = `Fecha: ${today}`;
            if (certStudentFullname) certStudentFullname.textContent = `${firstName} ${lastName}`;
            if (certStudentCourseLbl) certStudentCourseLbl.textContent = course.toUpperCase();
            if (scoreNumber) scoreNumber.textContent = score.toFixed(1);
            if (scoreDetails) {
                scoreDetails.textContent = `Has acertado ${correctCount} de 10 preguntas. (Nota mínima de aprobación: 7.0 / 10.0).`;
            }

            const docHeading = document.getElementById("cert-doc-heading");
            const scoreCircle = document.getElementById("cert-score-circle");
            const passBadge = document.getElementById("cert-pass-badge");
            const sealBox = document.getElementById("cert-seal-box");
            const sealText = document.getElementById("cert-seal-text");
            const msgTitle = document.getElementById("score-message-title");

            if (passed) {
                if (docHeading) docHeading.textContent = "CERTIFICADO DE APROBACIÓN ACADÉMICA";
                if (scoreCircle) scoreCircle.classList.remove("failed");
                if (passBadge) {
                    passBadge.classList.remove("failed");
                    passBadge.textContent = "ESTADO: APROBADO (≥ 7.0 / 10.0)";
                }
                if (sealBox) sealBox.classList.remove("failed");
                if (sealText) sealText.textContent = "✔ APROBADO";
                if (msgTitle) {
                    msgTitle.textContent = score >= 9
                        ? "Excelente desempeño en los 3 niveles de Blender CAD."
                        : "Has aprobado la evaluación teórica.";
                }
            } else {
                if (docHeading) docHeading.textContent = "REPORTE DE EVALUACIÓN ACADÉMICA";
                if (scoreCircle) scoreCircle.classList.add("failed");
                if (passBadge) {
                    passBadge.classList.add("failed");
                    passBadge.textContent = "ESTADO: NO APROBADO (< 7.0 / 10.0)";
                }
                if (sealBox) sealBox.classList.add("failed");
                if (sealText) sealText.textContent = "✖ REQUIERE REFUERZO";
                if (msgTitle) {
                    msgTitle.textContent = "No alcanzaste la nota mínima de 7.0 / 10.0. Revisa los 3 niveles e inténtalo de nuevo.";
                }
            }

            if (resultPanel) {
                resultPanel.classList.remove("hidden");
                resultPanel.scrollIntoView({ behavior: "smooth" });
            }
        });
    }

    const btnResetQuiz = document.getElementById("btn-reset-quiz");
    if (btnResetQuiz) {
        btnResetQuiz.addEventListener("click", () => {
            if (quizForm) quizForm.reset();
            const firstNameEl = document.getElementById("student-firstname");
            const lastNameEl = document.getElementById("student-lastname");
            const courseEl = document.getElementById("student-course");
            if (firstNameEl) firstNameEl.value = "";
            if (lastNameEl) lastNameEl.value = "";
            if (courseEl) courseEl.value = "";
            if (resultPanel) resultPanel.classList.add("hidden");
            document.querySelectorAll(".question-card").forEach((c) => c.classList.remove("correct-q", "wrong-q"));
            window.scrollTo({ top: 0, behavior: "smooth" });
        });
    }

    const btnPrintPdf = document.getElementById("btn-print-pdf");
    if (btnPrintPdf) {
        btnPrintPdf.addEventListener("click", () => {
            window.print();
        });
    }

    renderAllQuestions();
});