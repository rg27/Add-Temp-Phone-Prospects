let prospect_id; 

// --- UI / Error Handling ---
function clearErrors() {
    document.querySelectorAll(".error-message").forEach(span => span.textContent = "");
}

function showError(fieldId, message) {
    const errorSpan = document.getElementById(`error-${fieldId}`);
    if (errorSpan) errorSpan.textContent = message;
}

function showBuffer(message = "Processing...") {
    const buffer = document.getElementById("upload-buffer");
    const title = document.getElementById("upload-title");
    const bar = document.getElementById("upload-progress");
    
    if (title) title.textContent = message;
    if (buffer) buffer.classList.remove("hidden");
    
    if (bar) {
        bar.classList.remove("animate");
        void bar.offsetWidth; 
        bar.classList.add("animate");
    }
}

function hideBuffer() {
    const buffer = document.getElementById("upload-buffer");
    const bar = document.getElementById("upload-progress");
    if (buffer) buffer.classList.add("hidden");
    if (bar) bar.classList.remove("animate");
}

// Close button should still use close() to allow for quick exit without page refresh
async function closeWidget() {
    await ZOHO.CRM.UI.Popup.close().catch(err => console.error("Error closing widget:", err));
}

// --- Page Load Data Fetch ---
ZOHO.embeddedApp.on("PageLoad", async (entity) => {
    try {
        const entity_id = entity.EntityId;
        const dealResponse = await ZOHO.CRM.API.getRecord({
            Entity: "Deals",
            approved: "both",
            RecordID: entity_id,
        });
        
        if (dealResponse && dealResponse.data && dealResponse.data.length > 0) {
            const dealData = dealResponse.data[0];
            prospect_id = dealData.id;
            console.log(`Widget loaded for Deal ID: ${prospect_id}`);
        } else {
            console.error("Could not retrieve deal record data.");
        }

    } catch (err) {
        console.error("Error during PageLoad data fetch:", err);
    }
});

// --- Form Submission ---
async function update_record(event) {
    event.preventDefault();
    clearErrors();
    let hasError = false;

    const submitBtn = document.getElementById("submit_button_id");
    const tempNumberInput = document.getElementById("temp-number");
    const tempNumber = tempNumberInput?.value ? tempNumberInput.value.trim() : "";

    if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = "Submitting...";
        submitBtn.classList.add("is-submitting");
    }

    // --- Validation Checks ---
    if (!tempNumber) {
        showError("temp-number", "Temporary Number is required.");
        tempNumberInput.focus();
        hasError = true;
    } 
    else if (!tempNumber.startsWith('+')) {
        showError("temp-number", "You must enter a country code (e.g., +1, +44, +91).");
        tempNumberInput.focus();
        hasError = true;
    }
    
    const internationalPhoneRegex = /^\+[\d\s\-\(\)\.]{7,25}$/;
    if (tempNumber && !hasError && !internationalPhoneRegex.test(tempNumber)) {
         showError("temp-number", "Please enter a valid international phone format (e.g., +1 555 123 4567).");
         tempNumberInput.focus();
         hasError = true;
    }
    // -------------------------

    if (hasError) {
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = "Register";
            submitBtn.classList.remove("is-submitting");
        }
        hideBuffer();
        return;
    }

    showBuffer("Updating Prospect record in CRM...");

    try {
        // 1. Update the Prospect record. The script WAITS for the API response.
        await ZOHO.CRM.API.updateRecord({
            Entity: "Deals",
            APIData: {
                id: prospect_id,
                Temporary_Number: tempNumber,
            }
        });
        
        // Removed the fixed delay here.

        hideBuffer();
        
        // 2. CLOSE AND RELOAD: Execution proceeds immediately to close and signal refresh.
        await ZOHO.CRM.UI.Popup.closeReload(); 

    } catch (err) {
        console.error("Error on submit:", err);
        hideBuffer();
        const errorMessage = err?.data?.message || err?.message || "Submission failed. Check console for details.";
        showError("submit_button_id", errorMessage);

        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = "Register";
            submitBtn.classList.remove("is-submitting");
        }
    }
}

// --- Event Listener & Init ---
document.getElementById("record-form").addEventListener("submit", update_record);
ZOHO.embeddedApp.init();