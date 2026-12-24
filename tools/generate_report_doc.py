import os
import sys
import docx
from docx import Document
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml import parse_xml
from docx.oxml.ns import nsdecls

def set_cell_background(cell, fill_hex):
    tcPr = cell._tc.get_or_add_tcPr()
    shd = parse_xml(f'<w:shd {nsdecls("w")} w:fill="{fill_hex}"/>')
    tcPr.append(shd)

def set_cell_margins(cell, top=70, bottom=70, left=90, right=90):
    tcPr = cell._tc.get_or_add_tcPr()
    tcMar = parse_xml(f'<w:tcMar {nsdecls("w")}><w:top w:w="{top}" w:type="dxa"/><w:bottom w:w="{bottom}" w:type="dxa"/><w:left w:w="{left}" w:type="dxa"/><w:right w:w="{right}" w:type="dxa"/></w:tcMar>')
    tcPr.append(tcMar)

def create_report():
    doc = Document()
    
    # 0.8 in margins
    for section in doc.sections:
        section.top_margin = Inches(0.8)
        section.bottom_margin = Inches(0.8)
        section.left_margin = Inches(0.8)
        section.right_margin = Inches(0.8)

    styles = doc.styles
    normal_style = styles['Normal']
    normal_font = normal_style.font
    normal_font.name = 'Calibri'
    normal_font.size = Pt(10.5)
    normal_font.color.rgb = RGBColor(0x22, 0x22, 0x22)
    normal_style.paragraph_format.line_spacing = 1.15
    normal_style.paragraph_format.space_after = Pt(3)

    # Document Header
    p_title = doc.add_paragraph()
    p_title.paragraph_format.space_before = Pt(0)
    p_title.paragraph_format.space_after = Pt(2)
    r_title = p_title.add_run("Project Title: Smart AIoT Hand Glove for Racket Sports")
    r_title.font.name = 'Calibri'
    r_title.font.size = Pt(17)
    r_title.font.bold = True
    r_title.font.color.rgb = RGBColor(0x11, 0x22, 0x33)

    p_sub = doc.add_paragraph()
    p_sub.paragraph_format.space_before = Pt(0)
    p_sub.paragraph_format.space_after = Pt(10)
    r_sub = p_sub.add_run("High-rate edge sensing, causal biomechanical feature extraction, and in-browser XGBoost stroke classification with 3D rally simulation")
    r_sub.font.name = 'Calibri'
    r_sub.font.size = Pt(11)
    r_sub.font.italic = True
    r_sub.font.color.rgb = RGBColor(0x44, 0x55, 0x66)

    def add_sec_heading(title_text):
        p = doc.add_paragraph()
        p.paragraph_format.space_before = Pt(11)
        p.paragraph_format.space_after = Pt(3)
        p.paragraph_format.keep_with_next = True
        r = p.add_run(title_text)
        r.font.name = 'Calibri'
        r.font.size = Pt(12)
        r.font.bold = True
        r.font.color.rgb = RGBColor(0x00, 0x33, 0x66)
        return p

    def add_sub_heading(title_text):
        p = doc.add_paragraph()
        p.paragraph_format.space_before = Pt(7)
        p.paragraph_format.space_after = Pt(2)
        p.paragraph_format.keep_with_next = True
        r = p.add_run(title_text)
        r.font.name = 'Calibri'
        r.font.size = Pt(11)
        r.font.bold = True
        r.font.color.rgb = RGBColor(0x22, 0x44, 0x77)
        return p

    def add_bullet(text):
        p = doc.add_paragraph(style='List Bullet')
        p.paragraph_format.space_before = Pt(1)
        p.paragraph_format.space_after = Pt(2)
        p.paragraph_format.line_spacing = 1.15
        p.add_run(text)
        return p

    def add_p(text):
        p = doc.add_paragraph()
        p.paragraph_format.space_before = Pt(1)
        p.paragraph_format.space_after = Pt(3)
        p.paragraph_format.line_spacing = 1.15
        p.add_run(text)
        return p

    # 1. PROBLEM STATEMENT
    add_sec_heading("PROBLEM STATEMENT")
    add_p("In racket sports like table tennis and badminton, stroke consistency and power depend on wrist speed, racket face angle, and grip pressure at contact. Existing coaching and monitoring tools have several practical limits:")
    add_bullet("Optical occlusion and cost: Standard 30 to 60 fps cameras suffer from motion blur and line-of-sight occlusion when the torso or racket turns. Studio-grade optical motion capture systems cost over $15,000, require dedicated rooms, and cannot measure hand grip pressure.")
    add_bullet("Limits of consumer wearables: Smartwatches sample slowly (25 to 50 Hz), miss high-acceleration impact shocks, add weight to the wrist, and do not track finger movement or grip force.")
    add_bullet("Wireless transmission bottlenecks: Sending 200 Hz IMU and 860 SPS ADC streams from microcontrollers over standard Wi-Fi TCP or WebSocket connections causes buffer stalls of 1 to 3 seconds and 6% to 7% packet loss.")
    add_bullet("Data leakage during validation: Evaluating models on random window splits causes severe temporal data leakage, showing inflated ~95% accuracy that drops in real play.")

    # 2. PROPOSED SOLUTION & WORKING
    add_sec_heading("PROPOSED SOLUTION & WORKING")
    add_p("This project implements an AIoT hand glove that pairs high-rate motion and grip sensing with edge feature extraction, loss-tolerant telemetry, and in-browser machine learning inference:")
    add_bullet("Wearable hardware: The design splits across the wrist joint into a dorsal hand box and a forearm wrist box. The hand box holds an MPU6500 6-DOF IMU, two ADS1115 16-bit ADCs (I2C addresses 0x48 and 0x49), and six 10k voltage dividers. Five resistive flex sensors track finger bend, while a palm force-sensitive resistor measures grip pressure. A flexible four-wire twisted bus connects the hand box to a NodeMCU ESP8266 on the wrist.")
    add_bullet("Firmware and signal processing: The ESP8266 runs at 160 MHz. It reads IMU samples directly from hardware FIFO at 200 Hz (accel +/-16g, gyro +/-2000 dps) and runs interleaved ADC reads at 860 SPS. An onboard Mahony complementary filter removes gravity and rotates vectors into the hand coordinate frame, while a One Euro filter smooths finger bend. Telemetry transmits over paced binary UDP datagrams (~25 packets/s), reducing packet loss to 0.2%.")
    add_bullet("Edge inference and 3D simulation: A causal energy detector spots strokes above an energy threshold of 0.35, uses a 400 ms refractory window, and drops backswing recovery echoes using an opposing directional cosine check (cos theta < -0.30). A feature extractor computes 93 kinematic features over a causal window (ending 160 ms or 320 ms after peak energy). A compact in-browser XGBoost runtime evaluates these features in under 0.5 ms across five classes (Forehand Drive, Backhand Drive, Smash, Push, None), feeding an interactive Three.js table tennis rally engine.")

    # 3. IOT HARDWARE COMPONENTS
    add_sec_heading("IOT HARDWARE COMPONENTS")
    add_bullet("Microcontroller: NodeMCU 1.0 (ESP-12E module), Tensilica Xtensa LX106 clocked at 160 MHz, 4 MB flash, 80 KB RAM, integrated 802.11 b/g/n Wi-Fi.")
    add_bullet("Inertial Measurement Unit: InvenSense MPU6500 (address 0x68), 6-DOF, configured at +/-16g accelerometer and +/-2000 dps gyroscope, 512-byte FIFO, 99 Hz/92 Hz low-pass filter, 200 Hz sampling.")
    add_bullet("Analog-to-Digital Converters: Two Texas Instruments ADS1115 16-bit ADCs at 860 SPS. ADS1115 #1 (0x48) connects to thumb, index, middle, and ring flex dividers (gain +/-1.024V, 31.25 uV/LSB). ADS1115 #2 (0x49) reads pinky flex (A0, +/-1.024V) and palm force (A1, gain +/-4.096V, 125 uV/LSB).")
    add_bullet("Flex sensors: Five resistive bend sensors along the dorsal side of each finger.")
    add_bullet("Palm force sensor: One force-sensitive resistor on the palm measuring handle grip force.")
    add_bullet("Circuit conditioning: Six 10k 1% metal-film resistors in the hand box; 10 uF electrolytic and 100 nF ceramic capacitors across the 3V3/GND splice; onboard I2C pull-ups only.")
    add_bullet("Interconnect: Four twisted silicone wires (SDA on D2, SCL on D1, 3V3, GND) linking the hand box to the wrist box.")

    if os.path.exists("docs/images/wiring_diagram_v2.png"):
        p_img = doc.add_paragraph()
        p_img.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p_img.paragraph_format.space_before = Pt(4)
        p_img.paragraph_format.space_after = Pt(2)
        doc.add_picture("docs/images/wiring_diagram_v2.png", width=Inches(4.8))
        p_cap = doc.add_paragraph()
        p_cap.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p_cap.paragraph_format.space_after = Pt(6)
        r_c = p_cap.add_run("Figure 1: Glove wiring diagram v2, showing the hand box, 4-wire twisted splice, and wrist box.")
        r_c.font.size = Pt(9)
        r_c.font.italic = True
        r_c.font.color.rgb = RGBColor(0x55, 0x55, 0x55)

    # 4. COMMUNICATION PROTOCOLS
    add_sec_heading("COMMUNICATION PROTOCOLS")
    add_bullet("I2C Fast Mode (400 kHz): Master (ESP8266) to three slaves (0x48, 0x49, 0x68) with 1500 us clock stretch limit and a 9-clock bus recovery routine for stuck SDA lines.")
    add_bullet("Wi-Fi (802.11 b/g/n): Connects the glove to a local router or hotspot in station mode.")
    add_bullet("Paced binary UDP datagrams: Sends 28-byte headers followed by 85-byte IMU records (200 Hz) and 12-byte ADC records (860 SPS) at ~25 packets/s. Backed by a 5120-byte ring buffer with single-retry logic, measured loss dropped from 6.5% on TCP to 0.2% on UDP.")
    add_bullet("WebSocket (Port 81): Control channel for session start/stop and 30 Hz diagnostic JSON telemetry.")
    add_bullet("HTTP REST API (Port 80): Serves /api/calibration, /api/diag, /data, and an embedded HTML5 sensor diagnostic bench.")

    # 5. ADVANCED TECHNOLOGIES USED
    add_sec_heading("ADVANCED TECHNOLOGIES USED")
    add_bullet("Machine learning: XGBoost (multi:softprob, max depth 3, 200 estimators, learning rate 0.05, colsample 0.5, L2 regularization 2.0). Compared against LightGBM, HistGradientBoosting, Random Forest, Extra Trees, SVM, KNN, and MLP.")
    add_bullet("In-browser tree runtime: Python script (export_compact.py) exports tree splits to JSON. A TypeScript evaluator (xgb.ts) traverses trees directly using 32-bit floating point comparisons in under 0.5 ms per stroke.")
    add_bullet("Firmware: Written in C++17 on PlatformIO. Includes quaternion math (GloveMath.h), Mahony 6-DOF filter, One Euro adaptive filter, crystal drift tracking (SampleClock), and flash calibration with CRC32 checksums.")
    add_bullet("Web application and physics: Single-page TypeScript app with Three.js graphics, Web Audio synthesis, and a 480 Hz numerical ball physics solver (drag D=0.112, Magnus effect, table friction mu=0.22, restitution e=0.93).")

    # 6. AI/ML & CLOUD INTEGRATION
    add_sec_heading("AI/ML & CLOUD INTEGRATION")
    add_p("The machine learning pipeline handles segmentation, feature calculation, and client-side inference:")
    add_bullet("1. Causal stroke detection: The system calculates kinetic energy as E(t) = sqrt((|gyro|/500)^2 + (|acc|/2)^2), smoothed over 50 ms. It triggers above 0.35, notes the peak, and requires a 400 ms refractory gap. It drops follow-through swings within 900 to 1000 ms if peak energy ratio is under 0.5 or the swing direction points backward (cos theta < -0.30).")
    add_bullet("2. 93 live features: Extracted from a fixed causal window (480 ms before peak, ending 160 ms or 320 ms after peak). These include kinematic moments and extrema (40), angular and velocity integrals (12), pulse shapes (5), jerk (2), direction cosines (6), normalized swing trajectories (14), and roll/pitch angles (14).")
    add_bullet("3. Dataset and validation: 19 recorded sets across shadow play (6 sets) and live ball play (13 sets), yielding 169 live test windows across five classes (forehand drive, backhand drive, smash, push, none). Evaluated with Leave-One-Set-Out (LOSO) cross-validation (19 folds) to prevent temporal data leakage, which inflated random window splits to 95.4%.")

    add_sub_heading("Model Performance Summary Across Horizons")
    table2 = doc.add_table(rows=3, cols=6)
    table2.alignment = WD_TABLE_ALIGNMENT.CENTER
    table2.autofit = False

    headers2 = ["Model Horizon", "Classification Latency", "Test Acc", "Ball Sets Acc", "Macro-F1", "Bootstrap 95% CI"]
    col_widths2 = [Inches(1.2), Inches(1.5), Inches(0.9), Inches(1.0), Inches(0.9), Inches(1.3)]

    hdr_cells2 = table2.rows[0].cells
    for i, title in enumerate(headers2):
        hdr_cells2[i].text = title
        set_cell_background(hdr_cells2[i], "112233")
        set_cell_margins(hdr_cells2[i], top=70, bottom=70, left=50, right=50)
        p = hdr_cells2[i].paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        for r in p.runs:
            r.font.bold = True
            r.font.size = Pt(8.5)
            r.font.color.rgb = RGBColor(0xFF, 0xFF, 0xFF)

    data2 = [
        ["Live 160 ms", "185 ms (~40 ms after peak)", "77.5%", "83.0%", "0.738", "67.0% to 88.8%"],
        ["Live 320 ms", "345 ms (~200 ms after peak)", "80.5%", "84.0%", "0.765", "69.2% to 90.7%"]
    ]

    for row_idx, row_data in enumerate(data2):
        row_cells = table2.rows[row_idx + 1].cells
        bg_color = "F2F5F8" if row_idx % 2 == 1 else "FFFFFF"
        for col_idx, cell_value in enumerate(row_data):
            row_cells[col_idx].text = cell_value
            set_cell_background(row_cells[col_idx], bg_color)
            set_cell_margins(row_cells[col_idx], top=50, bottom=50, left=50, right=50)
            p = row_cells[col_idx].paragraphs[0]
            p.alignment = WD_ALIGN_PARAGRAPH.LEFT if col_idx == 0 else WD_ALIGN_PARAGRAPH.RIGHT
            for r in p.runs:
                r.font.size = Pt(8.5)
                r.font.bold = (col_idx == 2)

    for row in table2.rows:
        for idx, width in enumerate(col_widths2):
            row.cells[idx].width = width

    add_sub_heading("Confusion Matrices (Leave-One-Set-Out Evaluation)")
    
    if os.path.exists("docs/images/confusion_320.png"):
        p_img320 = doc.add_paragraph()
        p_img320.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p_img320.paragraph_format.space_before = Pt(4)
        p_img320.paragraph_format.space_after = Pt(2)
        doc.add_picture("docs/images/confusion_320.png", width=Inches(4.6))
        p_cap320 = doc.add_paragraph()
        p_cap320.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p_cap320.paragraph_format.space_after = Pt(4)
        r_c320 = p_cap320.add_run("Figure 2: Confusion matrix for the 320 ms live horizon model (80.5% pooled accuracy, 84.0% ball play accuracy).")
        r_c320.font.size = Pt(8.5)
        r_c320.font.italic = True
        r_c320.font.color.rgb = RGBColor(0x55, 0x55, 0x55)

    if os.path.exists("docs/images/confusion_160.png"):
        p_img160 = doc.add_paragraph()
        p_img160.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p_img160.paragraph_format.space_before = Pt(2)
        p_img160.paragraph_format.space_after = Pt(2)
        doc.add_picture("docs/images/confusion_160.png", width=Inches(4.6))
        p_cap160 = doc.add_paragraph()
        p_cap160.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p_cap160.paragraph_format.space_after = Pt(5)
        r_c160 = p_cap160.add_run("Figure 3: Confusion matrix for the 160 ms live horizon model (77.5% pooled accuracy, sub-200 ms latency).")
        r_c160.font.size = Pt(8.5)
        r_c160.font.italic = True
        r_c160.font.color.rgb = RGBColor(0x55, 0x55, 0x55)

    add_bullet("Modality ablation: IMU only: 64.8% accuracy. IMU with hand pose: 81.9% accuracy. Multimodal (IMU, pose, and fingers): 78.6% accuracy. Fingers only: 35.2% accuracy. This shows arm and wrist kinematics determine stroke category, while finger and palm sensors measure grip firmness and short pushes.")
    add_bullet("Top predictive features: imu_az_dv_post (gain 21.82), imu_gy_max (20.40), imu_gdir_y (18.06), imu_amag_mean (17.23), imu_gy_min (14.98), pose_pitch_min (14.21), and imu_acc_over_gyro (13.73).")

    # 7. DATA FLOW SUMMARY
    add_sec_heading("DATA FLOW SUMMARY")
    add_p("The complete data path is:")
    add_p("Sensors (Flex, FSR, MPU6500) -> Hand box conditioning and ADCs (860 SPS) -> 4-wire twisted I2C bus -> ESP8266 (FIFO 200 Hz, Mahony fusion, One Euro filter) -> Paced binary UDP (25 pkts/s) -> Local relay -> Browser client (causal detector, 93 features, in-browser XGBoost) -> 3D rally simulator.")
    add_p("Execution steps:")
    add_bullet("1. Boot and recovery: ESP8266 runs 9 clock pulses on SCL to clear stuck I2C lines, initializes ADCs at 0x48 and 0x49, sets MPU6500 to FIFO mode, and verifies EEPROM CRC.")
    add_bullet("2. FIFO and ADC acquisition: ESP8266 reads MPU FIFO batches at 200 Hz and interleaves ADS1115 conversions at 860 SPS.")
    add_bullet("3. Sensor fusion: Mahony filter computes orientation, rotates samples to the hand frame, and removes gravity. One Euro filter smooths finger bend.")
    add_bullet("4. Paced UDP streaming: Data is buffered in a ByteRing and sent in ~1000-byte UDP datagrams (25 packets/s) with a 10 ms retry.")
    add_bullet("5. Ingestion relay: A local Node.js relay forwards UDP packets to browser WebSockets.")
    add_bullet("6. Causal peak detection: EventDetector tracks energy E(t), identifies peak events, and drops backward recovery swings.")
    add_bullet("7. Feature extraction: Extracts 93 live features over the causal window ending 160 ms or 320 ms after peak.")
    add_bullet("8. In-browser inference: The TypeScript evaluator runs the feature vector through 600 decision trees in under 0.5 ms.")
    add_bullet("9. Game execution: Predicted stroke, speed, and timing grade control Three.js ball returns, audio effects, and rally score.")

    # 8. EXPECTED OUTCOMES & IMPACT
    add_sec_heading("EXPECTED OUTCOMES & IMPACT")
    add_bullet("Sub-200 ms latency: Classification completes within 185 ms (160 ms window) or 345 ms (320 ms window) of peak swing.")
    add_bullet("Classification accuracy: 80.5% pooled accuracy across all sets, 84.0% on live ball sets, and 88.0% when applying a 0.9 confidence threshold.")
    add_bullet("Reliable wireless transmission: Paced UDP datagrams cut packet loss from 6.5% to 0.2%, avoiding stream interruptions.")
    add_bullet("Zero cloud dependency: In-browser evaluation runs in under 0.5 ms without cloud compute or GPU requirements.")
    add_bullet("Low hardware cost: Total component cost is roughly ₹1,800 to ₹2,200 ($22 to $26), compared to $15,000 or more for optical motion capture systems.")

    # 9. TARGET USERS / BENEFICIARIES
    add_sec_heading("TARGET USERS / BENEFICIARIES")
    add_bullet("Athletes and players: Table tennis and racket sport players wanting objective stroke analytics and practice drills.")
    add_bullet("Coaches and academies: Training centers tracking player form, swing speed, and volume without camera occlusion.")
    add_bullet("Sports medicine and physical therapy: Clinicians tracking wrist jerk and grip pressure to spot over-gripping and reduce repetitive strain injuries like tennis elbow.")
    add_bullet("XR and gaming developers: Studios creating natural hand and racket tracking peripherals for virtual sports.")

    # 10. FUTURE SCOPE
    add_sec_heading("FUTURE SCOPE")
    add_bullet("ESP32-S3 migration: Move to an ESP32-S3 with Bluetooth 5.0 LE (BLE), integrated battery charging, and lower power consumption.")
    add_bullet("On-device TinyML and haptics: Run quantized TFLite Micro models directly on the microcontroller to drive small vibration motors on the fingers for immediate hit feedback.")
    add_bullet("9-DOF sensor fusion: Add an I2C magnetometer to prevent long-term yaw drift.")
    add_bullet("Multi-sport support: Extend stroke models to badminton (clears, drops, smashes), tennis, and squash.")

    doc.save("PROJECT_REPORT.docx")
    print("Saved humanized PROJECT_REPORT.docx successfully!")

if __name__ == "__main__":
    create_report()
