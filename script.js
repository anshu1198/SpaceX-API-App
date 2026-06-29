// API URLs
const OFFICAL_LAUNCHES_API = "https://api.spacexdata.com/v5/launches";
const OFFICIAL_ROCKETS_API = "https://api.spacexdata.com/v4/rockets";

const MIRROR_LAUNCHES_API = "https://raw.githubusercontent.com/nisrulz/android-spacex-app/main/api-server/server/data/launches_v5.json";
const MIRROR_ROCKETS_API = "https://raw.githubusercontent.com/nisrulz/android-spacex-app/main/api-server/server/data/rockets.json";

// Hardcoded fallback in case of complete offline status
const fallbackLaunches = [
  {
    name: "FalconSat (Demo)",
    date_utc: "2006-03-24T22:30:00.000Z",
    rocket: "5e9d0d95eda69955f709d1eb",
    upcoming: false,
    success: false,
    flight_number: 1,
    details: "Engine failure at 33 seconds and loss of vehicle. Shown as static fallback.",
    links: {
      patch: {
        small: "https://images2.imgbox.com/94/f2/NN6Ph45r_o.png",
        large: "https://images2.imgbox.com/5b/02/QcxHUb5V_o.png"
      }
    }
  },
  {
    name: "Demo Mission 2 (Demo)",
    date_utc: "2020-05-30T19:22:00.000Z",
    rocket: "5e9d0d95eda69973a809d1ec",
    upcoming: false,
    success: true,
    flight_number: 94,
    details: "First crewed flight to launch from the United States since the end of the Space Shuttle program in 2011.",
    links: {
      patch: {
        small: "https://images2.imgbox.com/eb/0f/Vev7xkUX_o.png",
        large: "https://images2.imgbox.com/ab/79/Wyc9K7fv_o.png"
      }
    }
  }
];

const fallbackRockets = [
  { id: "5e9d0d95eda69955f709d1eb", name: "Falcon 1" },
  { id: "5e9d0d95eda69973a809d1ec", name: "Falcon 9" }
];

// App State
let launches = [];
let rocketMap = {};

// Helper: Format status
function getStatus(launch) {
  if (launch.upcoming) return { text: "Upcoming", class: "upcoming" };
  if (launch.success) return { text: "Success", class: "success" };
  return { text: "Failed", class: "failed" };
}

// Helper: Get Image URL
function getImageUrl(launch, size = "small") {
  return launch.links?.patch?.[size] || "https://images2.imgbox.com/eb/0f/Vev7xkUX_o.png";
}

// Fetch helper with timeout
async function fetchWithTimeout(url, options = {}, timeout = 6000) {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeout);
  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    clearTimeout(id);
    return response;
  } catch (error) {
    clearTimeout(id);
    throw error;
  }
}

// Fetch Rockets and Launches
async function loadData() {
  const loadingEl = document.getElementById("loading");
  const errorEl = document.getElementById("error");
  
  loadingEl.style.display = "flex";
  errorEl.style.display = "none";
  errorEl.innerHTML = "";

  let rocketsData = [];
  let launchesData = [];
  let isMirrorUsed = false;

  // 1. Fetch Rockets (to resolve names locally)
  try {
    const res = await fetchWithTimeout(OFFICIAL_ROCKETS_API);
    if (!res.ok) throw new Error();
    rocketsData = await res.json();
  } catch {
    try {
      const res = await fetchWithTimeout(MIRROR_ROCKETS_API);
      if (res.ok) {
        rocketsData = await res.json();
        isMirrorUsed = true;
      } else {
        throw new Error();
      }
    } catch {
      rocketsData = fallbackRockets;
    }
  }

  // Build Rocket Map (ID -> Name)
  rocketsData.forEach(r => {
    rocketMap[r.id] = r.name;
  });

  // 2. Fetch Launches
  try {
    const res = await fetchWithTimeout(OFFICIAL_LAUNCHES_API);
    if (!res.ok) throw new Error();
    launchesData = await res.json();
  } catch {
    try {
      const res = await fetchWithTimeout(MIRROR_LAUNCHES_API);
      if (res.ok) {
        launchesData = await res.json();
        isMirrorUsed = true;
      } else {
        throw new Error();
      }
    } catch {
      launchesData = fallbackLaunches;
      errorEl.style.display = "block";
      errorEl.innerHTML = "Offline Mode: Showing local demo missions. Telemetry down.";
    }
  }

  launches = Array.isArray(launchesData) ? launchesData : [];
  
  // Sort launches chronologically descending (newest first)
  launches.sort((a, b) => new Date(b.date_utc) - new Date(a.date_utc));

  if (isMirrorUsed && launches.length > 0 && launches !== fallbackLaunches) {
    errorEl.style.display = "block";
    errorEl.innerHTML = "⚠️ Primary SpaceX API is currently down. Successfully fetched mission telemetry from our secure data mirror.";
  }

  fillYears();
  filter();
  loadingEl.style.display = "none";
}

// Populates Years filter dynamically
function fillYears() {
  const select = document.getElementById("yearFilter");
  select.innerHTML = '<option value="">All Years</option>';

  const years = [
    ...new Set(launches.map((l) => new Date(l.date_utc).getFullYear())),
  ].filter(y => !isNaN(y)).sort((a, b) => b - a);

  years.forEach((y) => {
    const option = document.createElement("option");
    option.value = y;
    option.textContent = y;
    select.appendChild(option);
  });
}

// Display Grid Cards
function display(data) {
  const missionsContainer = document.getElementById("missions");
  missionsContainer.innerHTML = "";

  if (data.length === 0) {
    missionsContainer.innerHTML = `
      <div class="empty-state">
        <p>No launches match the filter criteria. Try adjusting your parameters.</p>
      </div>
    `;
    return;
  }

  data.forEach((launch) => {
    const status = getStatus(launch);
    const image = getImageUrl(launch, "small");
    const rocketName = rocketMap[launch.rocket] || "Falcon 9";
    const dateStr = new Date(launch.date_utc).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });

    const card = document.createElement("div");
    card.className = "card";
    
    card.innerHTML = `
      <div class="card-img-container">
        <img src="${image}" alt="${launch.name} Mission Patch" loading="lazy">
      </div>
      <div class="card-body">
        <h2>${launch.name}</h2>
        <p>Date: <span>${dateStr}</span></p>
        <p>Rocket: <span>${rocketName}</span></p>
        <p>Status: <span class="badge ${status.class}">${status.text}</span></p>
      </div>
    `;

    card.onclick = () => showDetails(launch, rocketName);
    missionsContainer.appendChild(card);
  });
}

// Open Detail Modal
function showDetails(launch, rocketName) {
  const modal = document.getElementById("modal");
  const modalBody = document.getElementById("modalBody");
  
  const status = getStatus(launch);
  const image = getImageUrl(launch, "large");
  const localTimeStr = new Date(launch.date_utc).toLocaleString();

  modalBody.innerHTML = `
    <div class="modal-img-container">
      <img src="${image}" alt="${launch.name} Large Patch">
    </div>
    <div class="modal-body">
      <div class="modal-title-row">
        <h2>${launch.name}</h2>
        <span class="badge ${status.class}">${status.text}</span>
      </div>
      <p><b>Flight Number:</b> #${launch.flight_number}</p>
      <p><b>Rocket Vehicle:</b> ${rocketName}</p>
      <p><b>Launch Time (Local):</b> ${localTimeStr}</p>
      
      <p class="details">${launch.details || "No details or mission descriptions recorded for this flight sequence."}</p>
      
      <div class="modal-links">
        ${launch.links?.webcast ? `<a href="${launch.links.webcast}" target="_blank" class="modal-btn webcast">Watch Webcast</a>` : ""}
        ${launch.links?.wikipedia ? `<a href="${launch.links.wikipedia}" target="_blank" class="modal-btn wikipedia">Wikipedia</a>` : ""}
      </div>
    </div>
  `;

  modal.style.display = "block";
}

// Setup Modal Close Event listeners
document.getElementById("close").onclick = () => {
  document.getElementById("modal").style.display = "none";
};

window.onclick = (e) => {
  const modal = document.getElementById("modal");
  if (e.target === modal) {
    modal.style.display = "none";
  }
};

window.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    document.getElementById("modal").style.display = "none";
  }
});

// Filter Functionality
function filter() {
  const searchVal = document.getElementById("search").value.toLowerCase().trim();
  const yearVal = document.getElementById("yearFilter").value;
  const statusVal = document.getElementById("statusFilter").value;

  const filtered = launches.filter((l) => {
    // 1. Text Search matches Name or Details
    const nameMatches = l.name.toLowerCase().includes(searchVal);
    const detailsMatches = l.details ? l.details.toLowerCase().includes(searchVal) : false;
    const matchesSearch = nameMatches || detailsMatches;

    // 2. Year Filter matches Launch Year
    const launchYear = new Date(l.date_utc).getFullYear();
    const matchesYear = !yearVal || launchYear.toString() === yearVal;

    // 3. Status Filter matches Status
    let matchesStatus = true;
    if (statusVal === "success") {
      matchesStatus = l.success === true && !l.upcoming;
    } else if (statusVal === "failed") {
      matchesStatus = l.success === false && !l.upcoming;
    } else if (statusVal === "upcoming") {
      matchesStatus = l.upcoming === true;
    }

    return matchesSearch && matchesYear && matchesStatus;
  });

  display(filtered);
}

// Add Filter Event Listeners
document.getElementById("search").addEventListener("input", filter);
document.getElementById("yearFilter").addEventListener("change", filter);
document.getElementById("statusFilter").addEventListener("change", filter);

// Start Telemetry Load Sequence
loadData();
