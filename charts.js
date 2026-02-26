/**
 * Chart.js Configuration and Helpers
 * VBZ Punctuality Dashboard
 */

// Chart.js defaults for dark theme
Chart.defaults.color = '#a0a0b0';
Chart.defaults.borderColor = 'rgba(255, 255, 255, 0.1)';
Chart.defaults.font.family = "'Inter', sans-serif";

// Color palette for charts
const COLORS = {
    primary: '#6366f1',
    secondary: '#8b5cf6',
    success: '#22c55e',
    successLight: '#86efac',
    warning: '#eab308',
    danger: '#ef4444',
    dangerLight: '#fca5a5',

    // Delay distribution colors
    early: '#3b82f6',
    onTime: '#22c55e',
    late1to3: '#eab308',
    late3to5: '#f97316',
    lateOver5: '#ef4444',

    // Feb vs July
    feb: '#6366f1',
    july: '#f97316'
};

// Gradient helper
function createGradient(ctx, color1, color2) {
    const gradient = ctx.createLinearGradient(0, 0, 0, 300);
    gradient.addColorStop(0, color1);
    gradient.addColorStop(1, color2);
    return gradient;
}

/**
 * Create the districts bar chart
 */
function createDistrictsChart(ctx, data) {
    const labels = data.map(d => d.name);
    const values = data.map(d => d.onTimePercent);

    const colors = values.map(v => {
        if (v >= 85) return COLORS.success;
        if (v >= 75) return '#84cc16';
        if (v >= 65) return COLORS.warning;
        if (v >= 55) return '#f97316';
        return COLORS.danger;
    });

    return new Chart(ctx, {
        type: 'bar',
        data: {
            labels,
            datasets: [{
                label: 'On-Time %',
                data: values,
                backgroundColor: colors,
                borderRadius: 6,
                borderSkipped: false
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false
                },
                tooltip: {
                    backgroundColor: 'rgba(30, 30, 50, 0.9)',
                    titleColor: '#fff',
                    bodyColor: '#a0a0b0',
                    borderColor: 'rgba(255, 255, 255, 0.1)',
                    borderWidth: 1,
                    cornerRadius: 8,
                    padding: 12,
                    callbacks: {
                        label: (ctx) => `On-Time: ${ctx.raw.toFixed(1)}%`
                    }
                }
            },
            scales: {
                x: {
                    grid: {
                        display: false
                    },
                    ticks: {
                        maxRotation: 45,
                        minRotation: 45
                    }
                },
                y: {
                    beginAtZero: true,
                    max: 100,
                    ticks: {
                        callback: (value) => `${value}%`
                    }
                }
            }
        }
    });
}

/**
 * Create the delay distribution doughnut chart
 */
function createDistributionChart(ctx, data) {
    // Aggregate all distributions
    const totals = {
        early: 0,
        onTime: 0,
        late1to3: 0,
        late3to5: 0,
        lateOver5: 0
    };

    for (const d of data) {
        totals.early += d.distribution.early;
        totals.onTime += d.distribution.onTime;
        totals.late1to3 += d.distribution.late1to3;
        totals.late3to5 += d.distribution.late3to5;
        totals.lateOver5 += d.distribution.lateOver5;
    }

    return new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: ['Early (>1 min)', 'On-Time (±1 min)', '1-3 min late', '3-5 min late', '>5 min late'],
            datasets: [{
                data: [totals.early, totals.onTime, totals.late1to3, totals.late3to5, totals.lateOver5],
                backgroundColor: [
                    COLORS.early,
                    COLORS.onTime,
                    COLORS.late1to3,
                    COLORS.late3to5,
                    COLORS.lateOver5
                ],
                borderWidth: 0,
                hoverOffset: 10
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '60%',
            plugins: {
                legend: {
                    position: 'right',
                    labels: {
                        padding: 15,
                        usePointStyle: true,
                        pointStyle: 'circle'
                    }
                },
                tooltip: {
                    backgroundColor: 'rgba(30, 30, 50, 0.9)',
                    titleColor: '#fff',
                    bodyColor: '#a0a0b0',
                    borderColor: 'rgba(255, 255, 255, 0.1)',
                    borderWidth: 1,
                    cornerRadius: 8,
                    padding: 12,
                    callbacks: {
                        label: (ctx) => {
                            const total = ctx.dataset.data.reduce((a, b) => a + b, 0);
                            const pct = ((ctx.raw / total) * 100).toFixed(1);
                            return `${ctx.label}: ${pct}%`;
                        }
                    }
                }
            }
        }
    });
}

/**
 * Create the comparison bar chart (Feb vs July)
 */
function createComparisonChart(ctx, febData, julyData) {
    // Match Stadtkreise between datasets
    const labels = febData.map(d => d.name);
    const febValues = febData.map(d => d.onTimePercent);
    const julyValues = labels.map(name => {
        const match = julyData.find(d => d.name === name);
        return match ? match.onTimePercent : 0;
    });

    return new Chart(ctx, {
        type: 'bar',
        data: {
            labels,
            datasets: [
                {
                    label: 'February 2023',
                    data: febValues,
                    backgroundColor: COLORS.feb,
                    borderRadius: 4
                },
                {
                    label: 'July 2023',
                    data: julyValues,
                    backgroundColor: COLORS.july,
                    borderRadius: 4
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'top',
                    labels: {
                        padding: 20,
                        usePointStyle: true,
                        pointStyle: 'circle'
                    }
                },
                tooltip: {
                    backgroundColor: 'rgba(30, 30, 50, 0.9)',
                    titleColor: '#fff',
                    bodyColor: '#a0a0b0',
                    borderColor: 'rgba(255, 255, 255, 0.1)',
                    borderWidth: 1,
                    cornerRadius: 8,
                    padding: 12,
                    callbacks: {
                        label: (ctx) => `${ctx.dataset.label}: ${ctx.raw.toFixed(1)}%`
                    }
                }
            },
            scales: {
                x: {
                    grid: {
                        display: false
                    },
                    ticks: {
                        maxRotation: 45,
                        minRotation: 45
                    }
                },
                y: {
                    beginAtZero: true,
                    max: 100,
                    ticks: {
                        callback: (value) => `${value}%`
                    }
                }
            }
        }
    });
}

/**
 * Create detail panel distribution chart
 */
function createDetailChart(ctx, distribution) {
    return new Chart(ctx, {
        type: 'bar',
        data: {
            labels: ['Early', 'On-Time', '1-3 min', '3-5 min', '>5 min'],
            datasets: [{
                data: [
                    distribution.early,
                    distribution.onTime,
                    distribution.late1to3,
                    distribution.late3to5,
                    distribution.lateOver5
                ],
                backgroundColor: [
                    COLORS.early,
                    COLORS.onTime,
                    COLORS.late1to3,
                    COLORS.late3to5,
                    COLORS.lateOver5
                ],
                borderRadius: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false
                }
            },
            scales: {
                x: {
                    grid: {
                        display: false
                    }
                },
                y: {
                    beginAtZero: true,
                    ticks: {
                        callback: (value) => {
                            if (value >= 1000000) return `${(value / 1000000).toFixed(1)}M`;
                            if (value >= 1000) return `${(value / 1000).toFixed(0)}K`;
                            return value;
                        }
                    }
                }
            }
        }
    });
}

// Export for use in app.js
window.ChartHelpers = {
    createDistrictsChart,
    createDistributionChart,
    createComparisonChart,
    createDetailChart,
    COLORS
};
