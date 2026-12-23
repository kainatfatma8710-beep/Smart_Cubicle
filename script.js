
(() => {
"use strict";

const seed = [
["Jyoti Gautam KoirI","Digital Marketing",2027],
["Suman Das","Web Development",2027],
["Kainat Fatma","Web Development",2028],
["Anisha Roy","Web Development",2028],
["Anindita Paul","Digital Marketing",2027],
["Subrata Sahoo","Web Development",2027],
["Tanisha Banik","Web Development",2028],
["Chirag Mandal","Web Development",2028],
["Srijita Shaw","Digital Marketing",2027],
["Sourav Nath","Web Development",2027],
["Biswajit Mandal","Web Development",2028],
["Subhajit Kotal","Web Development",2028],
["Anisikha","Digital Marketing",2027],
["Subhajit Nandi","Web Development",2027],
["Saurav Kumar","Web Development",2028],
["Ashis Halder","Web Development",2027],
["Koustav Mallick","Web Development",2027],
["Isha Bhowmick","Web Development",2028],
["Ankur Modak","Web Development",2028],
["Mandeep Maparu","Web Development",2027],
["Arpan Gayen","Web Development",2027],
["Supriya Swayanshree Nayak","Web Development",2028]
];

const $ = id => document.getElementById(id);

const get = (key, fallback) => {
    try {
        return JSON.parse(localStorage.getItem(key)) ?? fallback;
    } catch {
        return fallback;
    }
};

const put = (key, value) =>
    localStorage.setItem(key, JSON.stringify(value));

let people = get("sca_people", null);

if (!Array.isArray(people)) {
    people = seed.map((x, i) => ({
        id: "p" + i,
        name: x[0],
        dept: x[1],
        year: String(x[2])
    }));
    put("sca_people", people);
}

let history = get("sca_history", []);
let plan = null;

const esc = s => String(s).replace(/[&<>"']/g, c => ({
    "&":"&amp;",
    "<":"&lt;",
    ">":"&gt;",
    '"':"&quot;",
    "'":"&#39;"
}[c]));

function notify(s) {
    let t = $("toast");
    t.textContent = s;
    t.classList.add("show");
    setTimeout(() => t.classList.remove("show"), 2400);
}

function stats() {
    let w = people.filter(x => x.dept === "Web Development").length;
    let m = people.length - w;
    let y = people.filter(x => x.year === "2028").length;

    [
        ["total", people.length],
        ["cubicles", Math.ceil(people.length / 4)],
        ["web", w],
        ["marketing", m],
        ["ctotal", people.length],
        ["cweb", w],
        ["cmkt", m],
        ["c2028", y]
    ].forEach(([id, v]) => $(id).textContent = v);
}

function view(v) {
    document.querySelectorAll(".view").forEach(x => x.classList.add("hidden"));
    $(v).classList.remove("hidden");

    document.querySelectorAll("[data-view]").forEach(b =>
        b.classList.toggle("active", b.dataset.view === v)
    );

    $("title").textContent = ({
        dashboard: "Dashboard",
        candidates: "Candidates",
        seating: "Seating Plan",
        history: "History"
    })[v];

    $("sidebar").classList.remove("open");

    if (v === "candidates") renderPeople();
    if (v === "history") renderHistory();
    if (v === "dashboard") recent();
}

function renderPeople() {
    let q = $("search").value.toLowerCase();
    let d = $("deptFilter").value;
    let y = $("yearFilter").value;

    let a = people.filter(p =>
        p.name.toLowerCase().includes(q) &&
        (d === "all" || p.dept === d) &&
        (y === "all" || p.year === y)
    );

    $("rows").innerHTML = a.map(p => `
        <tr>
            <td><b>${esc(p.name)}</b></td>
            <td><span class="pill ${p.dept === "Digital Marketing" ? "mkt" : ""}">${esc(p.dept)}</span></td>
            <td>${p.year}</td>
            <td>
                <div class="actions">
                    <button data-edit="${p.id}">Edit</button>
                    <button class="del" data-del="${p.id}">Delete</button>
                </div>
            </td>
        </tr>
    `).join("") || '<tr><td colspan="4">No candidates found.</td></tr>';

    $("shown").textContent = `Showing ${a.length} of ${people.length} candidates`;
    stats();
}

function modal(p) {
    $("modal").classList.remove("hidden");
    $("formTitle").textContent = p ? "Edit candidate" : "Add candidate";
    $("editId").value = p?.id || "";
    $("name").value = p?.name || "";
    $("department").value = p?.dept || "Web Development";
    $("year").value = p?.year || "2027";
}

function close() {
    $("modal").classList.add("hidden");
    $("candidateForm").reset();
}

// Previous-day pair checking
function pairs(prev) {
    let s = new Set();

    (prev?.groups || []).forEach(g => {
        let ids = g.people.map(p => p.id);

        for (let i = 0; i < ids.length; i++) {
            for (let j = i + 1; j < ids.length; j++) {
                s.add([ids[i], ids[j]].sort().join("|"));
            }
        }
    });

    return s;
}

// Smart seating allocation
function allocate() {
    let date = $("seatDate").value;

    if (!date) return message("Choose a seating date.", "error");

    let n = people.length;
    let k = Math.ceil(n / 4);

    let y = people.filter(p => p.year === "2028").length;
    let m = people.filter(p => p.dept === "Digital Marketing").length;

    if (y < k)
        return message(`At least ${k} candidates from 2028 are needed. Currently: ${y}.`, "error");

    if (m > k)
        return message(`There are ${m} Marketing candidates but only ${k} cubicles.`, "error");

    let prev = history
        .filter(h => h.date < date)
        .sort((a, b) => b.date.localeCompare(a.date))[0];

    let blocked = pairs(prev);

    let sizes = Array.from(
        {length: k},
        (_, i) => Math.floor(n / k) + (i < n % k ? 1 : 0)
    );

    for (let attempt = 0; attempt < 100; attempt++) {
        let groups = Array.from({length: k}, () => []);
        let arr = [...people].sort(() => Math.random() - 0.5);

        arr.sort((a, b) =>
            (b.year === "2028") - (a.year === "2028")
        );

        let nodes = 0;

        function solve(pos) {
            if (pos === arr.length)
                return groups.every(g => g.some(p => p.year === "2028"));

            if (++nodes > 60000) return false;

            let p = arr[pos];

            let opts = groups.map((g, i) => i).filter(i => {
                let g = groups[i];

                return g.length < sizes[i] &&
                    !(p.dept === "Digital Marketing" &&
                    g.some(x => x.dept === "Digital Marketing")) &&
                    !g.some(x =>
                        blocked.has([x.id, p.id].sort().join("|"))
                    );
            }).sort(() => Math.random() - 0.5);

            if (p.year === "2028") {
                opts.sort((a, b) =>
                    (groups[a].some(x => x.year === "2028") ? 1 : 0) -
                    (groups[b].some(x => x.year === "2028") ? 1 : 0)
                );
            }

            for (let i of opts) {
                groups[i].push(p);

                if (solve(pos + 1)) return true;

                groups[i].pop();
            }

            return false;
        }

        if (solve(0)) {
            plan = {
                date,
                groups: groups.map((g, i) => ({
                    number: i + 1,
                    people: g.map(p => ({...p}))
                }))
            };

            renderPlan();
            return message("Valid arrangement generated. Review it and save.", "success");
        }
    }

    message("No valid arrangement found with current previous-day restrictions. Check candidate details or select another date.", "error");
}

function message(s, type) {
    $("message").textContent = s;
    $("message").className = "message " + type;
}

function renderPlan() {
    $("result").classList.remove("hidden");

    $("summary").textContent =
        `${plan.groups.length} cubicles · ${people.length} candidates`;

    $("groups").innerHTML = plan.groups.map(g => `
        <article class="cubicle">
            <h3>Cubicle ${g.number} · ${g.people.length}/4 seats</h3>
            ${g.people.map(p => `
                <div class="seat">
                    <b>${esc(p.name)}</b>
                    <small>${esc(p.dept)} · ${p.year}</small>
                </div>
            `).join("")}
        </article>
    `).join("");
}

function save() {
    if (!plan) return;

    let i = history.findIndex(h => h.date === plan.date);

    if (i >= 0 && !confirm("Replace the seating plan already saved for this date?"))
        return;

    if (i >= 0) history.splice(i, 1);

    history.push(plan);
    put("sca_history", history);

    notify("Seating plan saved.");
    recent();
}

function recent() {
    let h = [...history].sort((a, b) =>
        b.date.localeCompare(a.date)
    )[0];

    $("recent").textContent = h
        ? `${h.date} · ${h.groups.length} cubicles · ${h.groups.reduce((n,g)=>n+g.people.length,0)} candidates`
        : "No seating plan saved yet.";
}

function renderHistory() {
    $("historyList").innerHTML = history.length
        ? [...history].sort((a,b)=>b.date.localeCompare(a.date)).map(h => `
            <article class="historycard">
                <h3>${h.date}</h3>
                <p>${h.groups.length} cubicles · ${h.groups.reduce((n,g)=>n+g.people.length,0)} candidates</p>
                ${h.groups.map(g => `
                    <small><b>Cubicle ${g.number}:</b>
                    ${g.people.map(p=>esc(p.name)).join(", ")}</small>
                `).join("")}
            </article>
        `).join("")
        : '<article class="panel">No saved seating history yet.</article>';
}

function exportCSV() {
    let csv = [
        ["Full Name","Department","Passing Year"],
        ...people.map(p => [p.name,p.dept,p.year])
    ].map(r =>
        r.map(x => '"' + String(x).replace(/"/g,'""') + '"').join(",")
    ).join("\r\n");

    let a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], {type:"text/csv"}));
    a.download = "candidates.csv";
    a.click();
    URL.revokeObjectURL(a.href);
}

document.addEventListener("DOMContentLoaded", () => {

    $("today").textContent = new Date().toLocaleDateString("en-IN");
    $("seatDate").value = new Date().toISOString().slice(0,10);

    $("loginForm").addEventListener("submit", e => {
        e.preventDefault();

        if ($("username").value === "admin" &&
            $("password").value === "admin123") {

            $("login").classList.add("hidden");
            $("app").classList.remove("hidden");

            sessionStorage.setItem("sca_login", "1");
            view("dashboard");

        } else {
            $("loginError").classList.remove("hidden");
        }
    });

    if (sessionStorage.getItem("sca_login") === "1") {
        $("login").classList.add("hidden");
        $("app").classList.remove("hidden");
    }

    $("logout").onclick = () => {
        sessionStorage.removeItem("sca_login");
        $("app").classList.add("hidden");
        $("login").classList.remove("hidden");
    };

    document.querySelectorAll("[data-view]").forEach(b =>
        b.onclick = () => view(b.dataset.view)
    );

    document.querySelectorAll("[data-go]").forEach(b =>
        b.onclick = () => view(b.dataset.go)
    );

    $("menu").onclick = () =>
        $("sidebar").classList.toggle("open");

    $("add").onclick = () => modal();

    $("close").onclick = close;

    $("candidateForm").onsubmit = e => {
        e.preventDefault();

        let id = $("editId").value;
        let n = $("name").value.trim();

        if (people.some(p =>
            p.name.toLowerCase() === n.toLowerCase() && p.id !== id
        )) {
            return alert("Candidate name already exists.");
        }

        if (id) {
            let p = people.find(x => x.id === id);
            Object.assign(p, {
                name: n,
                dept: $("department").value,
                year: $("year").value
            });
        } else {
            people.push({
                id: "p" + Date.now(),
                name: n,
                dept: $("department").value,
                year: $("year").value
            });
        }

        put("sca_people", people);
        close();
        renderPeople();
        notify("Candidate saved.");
    };

    $("rows").onclick = e => {
        let ed = e.target.dataset.edit;
        let del = e.target.dataset.del;

        if (ed) modal(people.find(p => p.id === ed));

        if (del) {
            let p = people.find(x => x.id === del);

            if (confirm("Delete " + p.name + "?")) {
                people = people.filter(x => x.id !== del);
                put("sca_people", people);
                renderPeople();
            }
        }
    };

    ["search","deptFilter","yearFilter"].forEach(id =>
        $(id).addEventListener(
            id === "search" ? "input" : "change",
            renderPeople
        )
    );

    $("export").onclick = exportCSV;
    $("generate").onclick = allocate;
    $("save").onclick = save;
    $("print").onclick = () => print();

    $("clear").onclick = () => {
        if (confirm("Clear all seating history?")) {
            history = [];
            put("sca_history", history);
            renderHistory();
            recent();
        }
    };

    stats();
    recent();
});
})();
