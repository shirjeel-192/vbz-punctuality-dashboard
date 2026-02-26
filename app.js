/**
 * VBZ Punctuality Dashboard - Main Application
 */

// State
let state = {
    currentMonth: 'feb',
    febData: null,
    julyData: null,
    stadtkreise: null,
    map: null,
    geoJsonLayer: null,
    charts: {
        districts: null,
        distribution: null,
        comparison: null,
        detail: null
    },
    selectedKreis: null
};

// Data URLs (using pre-computed JSON or fallback to sample)
const DATA_URLS = {
    feb: 'data/feb_2023.json',
    july: 'data/july_2023.json',
    stadtkreise: 'data/stadtkreise.geojson'
};

/**
 * Initialize the application
 */
async function init() {
    try {
        showLoading(true);

        // Load data
        await loadData();

        // Initialize map
        initMap();

        // Initialize charts
        initCharts();

        // Update stats
        updateStats();

        // Setup event listeners
        setupEventListeners();

        showLoading(false);
    } catch (error) {
        console.error('Failed to initialize:', error);
        showError(error.message);
    }
}

/**
 * Load all data files
 */
async function loadData() {
    try {
        // Try loading pre-computed data
        const [febRes, julyRes, geoRes] = await Promise.all([
            fetch(DATA_URLS.feb),
            fetch(DATA_URLS.july),
            fetch(DATA_URLS.stadtkreise)
        ]);

        if (!febRes.ok || !julyRes.ok || !geoRes.ok) {
            throw new Error('Data files not found. Please run: npm run preprocess');
        }

        state.febData = await febRes.json();
        state.julyData = await julyRes.json();
        state.stadtkreise = await geoRes.json();

        console.log('✅ Data loaded successfully');
        console.log(`   Feb 2023: ${state.febData.stadtkreise.length} districts`);
        console.log(`   July 2023: ${state.julyData.stadtkreise.length} districts`);

    } catch (error) {
        console.warn('Could not load pre-computed data:', error.message);
        console.log('📊 Using sample data for demo...');

        // Generate sample data for demo
        await loadSampleData();
    }
}

/**
 * Load sample data when preprocessing hasn't been run
 */
async function loadSampleData() {
    // Fetch Stadtkreise from API
    try {
        const geoRes = await fetch('https://www.ogd.stadt-zuerich.ch/wfs/geoportal/Stadtkreise?service=WFS&version=1.1.0&request=GetFeature&outputFormat=GeoJSON&typename=adm_stadtkreise_a');
        if (geoRes.ok) {
            state.stadtkreise = await geoRes.json();
        }
    } catch (e) {
        console.warn('Could not fetch Stadtkreise, using fallback');
    }

    // Generate sample data if no GeoJSON
    if (!state.stadtkreise) {
        state.stadtkreise = {
            type: 'FeatureCollection',
            features: []
        };
    }

    // Sample punctuality data based on typical VBZ performance
    const kreisNames = ['Kreis 1', 'Kreis 2', 'Kreis 3', 'Kreis 4', 'Kreis 5',
        'Kreis 6', 'Kreis 7', 'Kreis 8', 'Kreis 9', 'Kreis 10',
        'Kreis 11', 'Kreis 12'];

    function generateSampleData(baseOnTime, variance) {
        return {
            meta: { processedAt: new Date().toISOString(), isSample: true },
            stadtkreise: kreisNames.map(name => {
                const onTime = baseOnTime + (Math.random() - 0.5) * variance;
                const trips = Math.floor(50000 + Math.random() * 100000);
                return {
                    name,
                    totalTrips: trips,
                    avgDelay: Math.floor(30 + Math.random() * 60),
                    onTimePercent: Math.round(onTime * 10) / 10,
                    distribution: {
                        early: Math.floor(trips * 0.05),
                        onTime: Math.floor(trips * onTime / 100),
                        late1to3: Math.floor(trips * 0.15),
                        late3to5: Math.floor(trips * 0.05),
                        lateOver5: Math.floor(trips * 0.02)
                    },
                    topLines: [
                        { line: '4', trips: Math.floor(trips * 0.1), avgDelay: 35 },
                        { line: '10', trips: Math.floor(trips * 0.08), avgDelay: 42 },
                        { line: '31', trips: Math.floor(trips * 0.07), avgDelay: 28 }
                    ]
                };
            })
        };
    }

    state.febData = generateSampleData(75, 15);
    state.julyData = generateSampleData(72, 18);

    console.log('📊 Using sample data (run preprocessing for real data)');
}

/**
 * Initialize Leaflet map
 */
function initMap() {
    // Create map centered on Zürich
    state.map = L.map('map', {
        center: [47.3769, 8.5417],
        zoom: 12,
        zoomControl: true,
        attributionControl: true
    });

    // Add dark tile layer
    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
        attribution: '&copy; OpenStreetMap, &copy; CARTO',
        subdomains: 'abcd',
        maxZoom: 19
    }).addTo(state.map);

    // Add Stadtkreise polygons
    updateMapLayer();
}

/**
 * Update map layer with current month's data
 */
function updateMapLayer() {
    const data = state.currentMonth === 'july' ? state.julyData : state.febData;

    // Remove existing layer
    if (state.geoJsonLayer) {
        state.map.removeLayer(state.geoJsonLayer);
    }

    // Create new GeoJSON layer
    state.geoJsonLayer = L.geoJSON(state.stadtkreise, {
        style: (feature) => {
            const kreisName = feature.properties.bezeichnung || feature.properties.name || 'Unknown';
            const kreisData = data.stadtkreise.find(d =>
                d.name.toLowerCase().includes(kreisName.toLowerCase()) ||
                kreisName.toLowerCase().includes(d.name.toLowerCase())
            );

            const onTime = kreisData ? kreisData.onTimePercent : 70;

            return {
                fillColor: getColorForOnTime(onTime),
                weight: 2,
                opacity: 1,
                color: 'rgba(255, 255, 255, 0.3)',
                fillOpacity: 0.7
            };
        },
        onEachFeature: (feature, layer) => {
            const kreisName = feature.properties.bezeichnung || feature.properties.name || 'Unknown';
            const kreisData = data.stadtkreise.find(d =>
                d.name.toLowerCase().includes(kreisName.toLowerCase()) ||
                kreisName.toLowerCase().includes(d.name.toLowerCase())
            );

            // Popup content
            const popupContent = kreisData ? `
                <div class="popup-content">
                    <h4>${kreisData.name}</h4>
                    <div class="popup-stat">
                        <span>On-Time:</span>
                        <span>${kreisData.onTimePercent.toFixed(1)}%</span>
                    </div>
                    <div class="popup-stat">
                        <span>Avg Delay:</span>
                        <span>${kreisData.avgDelay}s</span>
                    </div>
                    <div class="popup-stat">
                        <span>Total Trips:</span>
                        <span>${kreisData.totalTrips.toLocaleString()}</span>
                    </div>
                </div>
            ` : `<div class="popup-content"><h4>${kreisName}</h4><p>No data available</p></div>`;

            layer.bindPopup(popupContent);

            // Hover effects
            layer.on({
                mouseover: (e) => {
                    const l = e.target;
                    l.setStyle({
                        weight: 3,
                        color: '#fff',
                        fillOpacity: 0.9
                    });
                    l.bringToFront();
                },
                mouseout: (e) => {
                    state.geoJsonLayer.resetStyle(e.target);
                },
                click: () => {
                    if (kreisData) {
                        showKreisDetails(kreisData);
                    }
                }
            });
        }
    }).addTo(state.map);

    // Fit bounds if we have features
    if (state.stadtkreise.features && state.stadtkreise.features.length > 0) {
        state.map.fitBounds(state.geoJsonLayer.getBounds(), { padding: [20, 20] });
    }
}

/**
 * Get color based on on-time percentage
 */
function getColorForOnTime(pct) {
    if (pct >= 85) return '#22c55e';
    if (pct >= 75) return '#84cc16';
    if (pct >= 65) return '#eab308';
    if (pct >= 55) return '#f97316';
    return '#ef4444';
}

/**
 * Initialize all charts
 */
function initCharts() {
    const data = getCurrentData();

    // Districts bar chart
    const districtsCtx = document.getElementById('chart-districts').getContext('2d');
    state.charts.districts = ChartHelpers.createDistrictsChart(districtsCtx, data.stadtkreise);

    // Distribution chart
    const distCtx = document.getElementById('chart-distribution').getContext('2d');
    state.charts.distribution = ChartHelpers.createDistributionChart(distCtx, data.stadtkreise);

    // Comparison chart (hidden initially)
    const compCtx = document.getElementById('chart-comparison').getContext('2d');
    state.charts.comparison = ChartHelpers.createComparisonChart(
        compCtx,
        state.febData.stadtkreise,
        state.julyData.stadtkreise
    );
}

/**
 * Update charts for current month
 */
function updateCharts() {
    const data = getCurrentData();

    // Update districts chart
    if (state.charts.districts) {
        state.charts.districts.data.labels = data.stadtkreise.map(d => d.name);
        state.charts.districts.data.datasets[0].data = data.stadtkreise.map(d => d.onTimePercent);
        state.charts.districts.data.datasets[0].backgroundColor = data.stadtkreise.map(d =>
            getColorForOnTime(d.onTimePercent)
        );
        state.charts.districts.update();
    }

    // Update distribution chart
    if (state.charts.distribution) {
        const totals = { early: 0, onTime: 0, late1to3: 0, late3to5: 0, lateOver5: 0 };
        for (const d of data.stadtkreise) {
            totals.early += d.distribution.early;
            totals.onTime += d.distribution.onTime;
            totals.late1to3 += d.distribution.late1to3;
            totals.late3to5 += d.distribution.late3to5;
            totals.lateOver5 += d.distribution.lateOver5;
        }
        state.charts.distribution.data.datasets[0].data = [
            totals.early, totals.onTime, totals.late1to3, totals.late3to5, totals.lateOver5
        ];
        state.charts.distribution.update();
    }
}

/**
 * Update stats cards
 */
function updateStats() {
    const data = getCurrentData();

    // Calculate aggregates
    let totalTrips = 0;
    let totalOnTime = 0;
    let totalDelay = 0;
    let bestKreis = data.stadtkreise[0];

    for (const kreis of data.stadtkreise) {
        totalTrips += kreis.totalTrips;
        totalOnTime += kreis.distribution.onTime;
        totalDelay += kreis.avgDelay * kreis.totalTrips;

        if (kreis.onTimePercent > bestKreis.onTimePercent) {
            bestKreis = kreis;
        }
    }

    const avgOnTime = (totalOnTime / totalTrips) * 100;
    const avgDelay = totalDelay / totalTrips;

    // Update DOM
    document.getElementById('stat-ontime').textContent = `${avgOnTime.toFixed(1)}%`;
    document.getElementById('stat-avgdelay').textContent = `${Math.round(avgDelay)}s`;
    document.getElementById('stat-trips').textContent = formatNumber(totalTrips);
    document.getElementById('stat-bestkreis').textContent = bestKreis.name;
}

/**
 * Show Kreis details panel
 */
function showKreisDetails(kreisData) {
    state.selectedKreis = kreisData;

    // Hide placeholder, show content
    document.querySelector('.details-header').style.display = 'none';
    const content = document.getElementById('details-content');
    content.style.display = 'block';

    // Update values
    document.getElementById('detail-name').textContent = kreisData.name;
    document.getElementById('detail-ontime').textContent = `${kreisData.onTimePercent.toFixed(1)}%`;
    document.getElementById('detail-delay').textContent = `${kreisData.avgDelay}s`;
    document.getElementById('detail-trips').textContent = formatNumber(kreisData.totalTrips);

    // Update detail chart
    const ctx = document.getElementById('detail-chart').getContext('2d');
    if (state.charts.detail) {
        state.charts.detail.destroy();
    }
    state.charts.detail = ChartHelpers.createDetailChart(ctx, kreisData.distribution);

    // Update lines list
    const linesList = document.getElementById('detail-lines-list');
    linesList.innerHTML = kreisData.topLines.map(line => `
        <li>
            <span class="line-badge">${line.line}</span>
            <span>${formatNumber(line.trips)} trips</span>
            <span>${line.avgDelay > 0 ? '+' : ''}${line.avgDelay}s</span>
        </li>
    `).join('');
}

/**
 * Get current month's data
 */
function getCurrentData() {
    return state.currentMonth === 'july' ? state.julyData : state.febData;
}

/**
 * Setup event listeners
 */
function setupEventListeners() {
    // Month toggle buttons
    document.querySelectorAll('.toggle-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const month = btn.dataset.month;

            // Update button states
            document.querySelectorAll('.toggle-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');

            // Handle compare mode
            if (month === 'compare') {
                showCompareMode(true);
            } else {
                showCompareMode(false);
                state.currentMonth = month;
                updateMapLayer();
                updateCharts();
                updateStats();

                // Update detail panel if a kreis was selected
                if (state.selectedKreis) {
                    const data = getCurrentData();
                    const updatedKreis = data.stadtkreise.find(d => d.name === state.selectedKreis.name);
                    if (updatedKreis) {
                        showKreisDetails(updatedKreis);
                    }
                }
            }
        });
    });
}

/**
 * Show/hide comparison mode
 */
function showCompareMode(show) {
    const compSection = document.getElementById('comparison-section');
    const chartsSection = document.querySelector('.charts-section');

    if (show) {
        compSection.style.display = 'block';
        chartsSection.style.display = 'none';
    } else {
        compSection.style.display = 'none';
        chartsSection.style.display = 'grid';
    }
}

/**
 * Show/hide loading overlay
 */
function showLoading(show) {
    const overlay = document.getElementById('loading-overlay');
    if (show) {
        overlay.classList.remove('hidden');
    } else {
        overlay.classList.add('hidden');
    }
}

/**
 * Show error message
 */
function showError(message) {
    showLoading(false);
    const overlay = document.getElementById('loading-overlay');
    overlay.innerHTML = `
        <div style="text-align: center; color: #ef4444;">
            <div style="font-size: 3rem; margin-bottom: 1rem;">⚠️</div>
            <h2>Error Loading Data</h2>
            <p style="color: #a0a0b0; margin: 1rem 0;">${message}</p>
            <p style="color: #6b6b7b; font-size: 0.875rem;">
                Run <code style="background: rgba(255,255,255,0.1); padding: 2px 6px; border-radius: 4px;">npm install && npm run preprocess</code> to generate data files.
            </p>
        </div>
    `;
    overlay.classList.remove('hidden');
}

/**
 * Format large numbers
 */
function formatNumber(num) {
    if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
    if (num >= 1000) return `${(num / 1000).toFixed(0)}K`;
    return num.toLocaleString();
}

// Initialize on DOM ready
document.addEventListener('DOMContentLoaded', init);
