"use strict";

var canvas, gl, program;
var points = [];
var colors = [];
var normals = [];
var vBuffer, cBuffer;
var modelViewMatrixLoc, projectionMatrixLoc, normalMatrixLoc;;
var modelViewMatrix, projectionMatrix;
var modelViewStack = [];

// Lighting Variables
var lightPosition = vec4(10.0, 20.0, 30.0, 1.0);
var lightAmbient = vec4(0.4, 0.4, 0.4, 1.0);  // Soft ambient
var lightDiffuse = vec4(1.0, 1.0, 1.0, 1.0);  // White light
var lightSpecular = vec4(1.0, 1.0, 1.0, 1.0); // Shiny highlights
var materialAmbient = vec4(1.0, 1.0, 1.0, 1.0);
var materialDiffuse = vec4(1.0, 1.0, 1.0, 1.0);
var materialSpecular = vec4(1.0, 1.0, 1.0, 1.0);
var materialShininess = 50.0;

var cameraAngle = 0.0; // New camera rotation

// Robot parameters (angles)
var theta = {
    base: 0,
    lowerArm: 0,
    upperArm: 0,
    gripper: 0,
    lowerFinger: -30,
    upperFinger: 15,
};

// Dimensions
var BASE_HEIGHT = 2.0;
var BASE_WIDTH = 5.0;
var LOWER_ARM_HEIGHT = 6.0;
var LOWER_ARM_WIDTH = 1.0;
var UPPER_ARM_HEIGHT = 6.0;
var UPPER_ARM_WIDTH = 1.0;
var GRIPPER_BASE_WIDTH = 2.5;
var GRIPPER_BASE_HEIGHT = 1.0;
var LOWER_FINGER_WIDTH = 0.5;
var LOWER_FINGER_HEIGHT = 1.5;
var UPPER_FINGER_WIDTH = 0.5;
var UPPER_FINGER_HEIGHT = 4.0;

var NumVertices = 36;

var vertices = [
    vec4(-0.5, -0.5, 0.5, 1.0),
    vec4(-0.5, 0.5, 0.5, 1.0),
    vec4(0.5, 0.5, 0.5, 1.0),
    vec4(0.5, -0.5, 0.5, 1.0),
    vec4(-0.5, -0.5, -0.5, 1.0),
    vec4(-0.5, 0.5, -0.5, 1.0),
    vec4(0.5, 0.5, -0.5, 1.0),
    vec4(0.5, -0.5, -0.5, 1.0)
];

var vertexColors = [
    vec4(0.2, 0.2, 0.2, 1.0), // dark grey
    vec4(1.0, 0.0, 0.0, 1.0), // red
    vec4(1.0, 1.0, 0.0, 1.0), // yellow
    vec4(0.0, 1.0, 0.0, 1.0), // green
    vec4(0.0, 0.0, 1.0, 1.0), // blue
    vec4(1.0, 0.0, 1.0, 1.0), // magenta
    vec4(0.0, 1.0, 1.0, 1.0), // cyan
    vec4(1.0, 1.0, 1.0, 1.0)  // white
];

// Object parameters
var objectInfo = {
    position: vec3(10.0, -2.0, 0.0), // Moved closer so arm can reach
    isHeld: false,
    width: 2.0,
    height: 2.0,
    depth: 2.0
};
var targetPosition = vec3(-10.0, -2.0, 0.0);

var isAnimating = false;
var keyframes = [];
var currentStep = 0;

window.onload = function init() {
    canvas = document.getElementById("gl-canvas");

    gl = canvas.getContext('webgl2');
    if (!gl) { alert("WebGL 2.0 isn't available"); }

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(1.0, 1.0, 1.0, 1.0);
    gl.enable(gl.DEPTH_TEST);

    // Load shaders
    program = initShaders(gl, "vertex-shader", "fragment-shader");
    gl.useProgram(program);

    // Generate Geometry
    generateGeometry();

    // Create Buffers
    var vBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, flatten(points), gl.STATIC_DRAW);

    var positionLoc = gl.getAttribLocation(program, "aPosition");
    gl.vertexAttribPointer(positionLoc, 4, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(positionLoc);

    var nBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, nBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, flatten(normals), gl.STATIC_DRAW);

    var normalLoc = gl.getAttribLocation(program, "aNormal");
    gl.vertexAttribPointer(normalLoc, 3, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(normalLoc);

    var cBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, cBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, flatten(colors), gl.STATIC_DRAW);

    var colorLoc = gl.getAttribLocation(program, "aColor");
    gl.vertexAttribPointer(colorLoc, 4, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(colorLoc);

    modelViewMatrixLoc = gl.getUniformLocation(program, "modelViewMatrix");
    projectionMatrix = ortho(-20, 20, -10, 30, -20, 20);
    projectionMatrixLoc = gl.getUniformLocation(program, "projectionMatrix");
    normalMatrixLoc = gl.getUniformLocation(program, "uNormalMatrix");

    // Light Products
    var ambientProduct = mult(lightAmbient, materialAmbient);
    var diffuseProduct = mult(lightDiffuse, materialDiffuse);
    var specularProduct = mult(lightSpecular, materialSpecular);

    gl.uniform4fv(gl.getUniformLocation(program, "uAmbientProduct"), flatten(ambientProduct));
    gl.uniform4fv(gl.getUniformLocation(program, "uDiffuseProduct"), flatten(diffuseProduct));
    gl.uniform4fv(gl.getUniformLocation(program, "uSpecularProduct"), flatten(specularProduct));
    gl.uniform4fv(gl.getUniformLocation(program, "uLightPosition"), flatten(lightPosition));
    gl.uniform1f(gl.getUniformLocation(program, "uShininess"), materialShininess);

    // Setup UI and Logic
    configInput();

    render();
};

function generateGeometry() {
    colorCube();
    blueObjectCube();
}

function blueObjectCube() {
    quad(1, 0, 3, 2, vec4(0.4, 0.6, 1.0, 1.0), vec3(0, 0, 1));
    quad(2, 3, 7, 6, vec4(0.3, 0.5, 1.0, 1.0), vec3(1, 0, 0));
    quad(3, 0, 4, 7, vec4(0.5, 0.7, 1.0, 1.0), vec3(0, -1, 0));
    quad(6, 5, 1, 2, vec4(0.2, 0.6, 1.0, 1.0), vec3(0, 1, 0));
    quad(4, 5, 6, 7, vec4(0.3, 0.4, 0.9, 1.0), vec3(0, 0, -1));
    quad(5, 4, 0, 1, vec4(0.4, 0.5, 1.0, 1.0), vec3(-1, 0, 0));
}

function colorCube() {
    // Front Face (z = 0.5) -> Normal (0,0,1)
    quad(1, 0, 3, 2, null, vec3(0, 0, 1));
    // Right Face (x = 0.5) -> Normal (1,0,0)
    quad(2, 3, 7, 6, null, vec3(1, 0, 0));
    // Bottom Face (y = -0.5) -> Normal (0,-1,0)
    quad(3, 0, 4, 7, null, vec3(0, -1, 0));
    // Top Face (y = 0.5) -> Normal (0,1,0)
    quad(6, 5, 1, 2, null, vec3(0, 1, 0));
    // Back Face (z = -0.5) -> Normal (0,0,-1)
    quad(4, 5, 6, 7, null, vec3(0, 0, -1));
    // Left Face (x = -0.5) -> Normal (-1,0,0)
    quad(5, 4, 0, 1, null, vec3(-1, 0, 0));
}

function quad(a, b, c, d, colorOverride, normalVec) {
    var indices = [a, b, c, a, c, d];

    for (var i = 0; i < indices.length; ++i) {
        points.push(vertices[indices[i]]);
        normals.push(normalVec); // Push normal for every vertex
        if (colorOverride) {
            colors.push(colorOverride);
        } else {
            colors.push(vertexColors[a]);
        }
    }
}

function scalem(x, y, z) {
    if (Array.isArray(x) && x.length == 3) {
        z = x[2];
        y = x[1];
        x = x[0];
    }

    var result = mat4();
    result[0][0] = x;
    result[1][1] = y;
    result[2][2] = z;

    return result;
}

function pushMatrix() {
    var copy = mat4();
    for (var i = 0; i < 4; i++) {
        for (var j = 0; j < 4; j++) {
            copy[i][j] = modelViewMatrix[i][j];
        }
    }
    modelViewStack.push(copy);
}

function popMatrix() {
    if (modelViewStack.length == 0) {
        throw "Invalid popMatrix!";
    }
    modelViewMatrix = modelViewStack.pop();
}

function updateNormalMatrix() {
    // Normal Matrix is 3x3 Upper Left of MV. 
    // For uniform scaling, just taking upper 3x3 is sufficient.
    // For non-uniform scaling, we need inverse transpose, but let's keep it simple for this assignment.
    var N = mat3();
    for (var i = 0; i < 3; i++) for (var j = 0; j < 3; j++) N[i][j] = modelViewMatrix[i][j];
    gl.uniformMatrix3fv(normalMatrixLoc, false, flatten(N));
}

function base() {
    var s = scale(BASE_WIDTH, BASE_HEIGHT, BASE_WIDTH);
    // Draw base centered above y=0
    var instanceMatrix = mult(translate(0.0, 0.5 * BASE_HEIGHT, 0.0), s);

    var t = mult(modelViewMatrix, instanceMatrix);
    sendMatrices(t);
    gl.drawArrays(gl.TRIANGLES, 0, NumVertices);
}

function lowerArm() {
    var s = scale(LOWER_ARM_WIDTH, LOWER_ARM_HEIGHT, LOWER_ARM_WIDTH);
    var instanceMatrix = mult(translate(0.0, 0.5 * LOWER_ARM_HEIGHT, 0.0), s);

    var t = mult(modelViewMatrix, instanceMatrix);
    sendMatrices(t);
    gl.drawArrays(gl.TRIANGLES, 0, NumVertices);
}

function upperArm() {
    var s = scale(UPPER_ARM_WIDTH, UPPER_ARM_HEIGHT, UPPER_ARM_WIDTH);
    var instanceMatrix = mult(translate(0.0, 0.5 * UPPER_ARM_HEIGHT, 0.0), s);

    var t = mult(modelViewMatrix, instanceMatrix);
    sendMatrices(t);
    gl.drawArrays(gl.TRIANGLES, 0, NumVertices);
}

function drawGripper() {
    var s = scale(GRIPPER_BASE_WIDTH, GRIPPER_BASE_HEIGHT, GRIPPER_BASE_WIDTH);
    var instanceMatrix = mult(translate(0.0, 0.5 * GRIPPER_BASE_HEIGHT, 0.0), s);

    var t = mult(modelViewMatrix, instanceMatrix);
    sendMatrices(t);
    gl.drawArrays(gl.TRIANGLES, 0, NumVertices);
}

function drawLowerFinger() {
    var s = scale(LOWER_FINGER_WIDTH, LOWER_FINGER_HEIGHT, LOWER_FINGER_WIDTH);
    var instanceMatrix = mult(translate(0.0, 0.5 * LOWER_FINGER_HEIGHT, 0.0), s);

    var t = mult(modelViewMatrix, instanceMatrix);
    sendMatrices(t);
    gl.drawArrays(gl.TRIANGLES, 0, NumVertices);
}

function drawUpperFinger() {
    var s = scale(UPPER_FINGER_WIDTH, UPPER_FINGER_HEIGHT, UPPER_FINGER_WIDTH);
    var instanceMatrix = mult(translate(0.0, 0.5 * UPPER_FINGER_HEIGHT, 0.0), s);

    var t = mult(modelViewMatrix, instanceMatrix);
    sendMatrices(t);
    gl.drawArrays(gl.TRIANGLES, 0, NumVertices);
}

function drawObject() {
    var s = scale(objectInfo.width, objectInfo.height, objectInfo.depth);
    var instanceMatrix = mult(translate(0.0, 0.0, 0.0), s); // Already translated in render

    var t = mult(modelViewMatrix, instanceMatrix);
    sendMatrices(t);
    // Use second set of vertices (offset 36)
    gl.drawArrays(gl.TRIANGLES, 36, NumVertices);
}

function drawTargetShadow() {
    var s = scale(objectInfo.width, 0.1, objectInfo.depth);
    var instanceMatrix = mult(translate(0.0, 0.0, 0.0), s);

    var t = mult(modelViewMatrix, instanceMatrix);
    sendMatrices(t);

    // Disable color attribute to draw shadow in grey
    var vColor = gl.getAttribLocation(program, "aColor");
    gl.disableVertexAttribArray(vColor);
    gl.vertexAttrib4fv(vColor, [0.3, 0.3, 0.3, 1.0]);

    gl.drawArrays(gl.TRIANGLES, 0, NumVertices);

    gl.enableVertexAttribArray(vColor);
}

function drawObjectHeld() {
    // Drawn relative to gripper center
    // Adjust position to be "between" fingers
    pushMatrix();
    // Move "out" from the palm to align with fingertips
    modelViewMatrix = mult(modelViewMatrix, translate(0.0, 2.5, 0.0));
    var instanceMatrix = mult(modelViewMatrix, scalem(objectInfo.width, objectInfo.height, objectInfo.depth));
    gl.uniformMatrix4fv(modelViewMatrixLoc, false, flatten(instanceMatrix));
    gl.drawArrays(gl.TRIANGLES, 36, 36);
    popMatrix();
}

function sendMatrices(mv) {
    gl.uniformMatrix4fv(modelViewMatrixLoc, false, flatten(mv));
    var N = normalMatrix(mv, true);

    gl.uniformMatrix3fv(normalMatrixLoc, false, flatten(N));
}

function solveIK(targetX, targetY) {
    // Lengths from your definitions
    var L1 = 6.0;  // Lower Arm
    var L2 = 6.0;  // Upper Arm

    // Distance from Wrist joint to the Object Center (Vertical Grip)
    // Palm(1.0) + FingerCenter(~1.5) = 2.5
    var gripOffset = 2.5;

    // Target for the Wrist Joint (not the object)
    // We want the wrist to be directly above the object
    var wristX = targetX;
    var wristY = targetY + gripOffset;

    // Shift coordinates relative to Shoulder Pivot (0, BASE_HEIGHT)
    var dx = Math.abs(wristX); // Work in 2D quadrant 1
    var dy = wristY - 2.0;     // Subtract BASE_HEIGHT (2.0)

    var r = Math.sqrt(dx * dx + dy * dy);

    // Reach Limitation
    if (r > (L1 + L2)) 
        r = L1 + L2 - 0.01;

    // Law of Cosines for Elbow (Internal Angle)
    var cosElbow = (L1 * L1 + L2 * L2 - r * r) / (2 * L1 * L2);
    // Clamp to avoid math errors
    if (cosElbow > 1) cosElbow = 1;
    if (cosElbow < -1) cosElbow = -1;

    var elbowRad = Math.acos(cosElbow);
    var elbowDeg = (Math.PI - elbowRad) * (180 / Math.PI); // Convert to robot angle

    // Law of Cosines for Shoulder (Beta)
    var cosBeta = (L1 * L1 + r * r - L2 * L2) / (2 * L1 * r);
    if (cosBeta > 1) cosBeta = 1;
    if (cosBeta < -1) cosBeta = -1;
    var beta = Math.acos(cosBeta);

    var alpha = Math.atan2(dy, dx);
    var shoulderRad = alpha + beta;

    // Convert to robot angle (0 is Vertical Up)
    var shoulderDeg = 90 - (shoulderRad * 180 / Math.PI);

    // Calculate Gripper Angle to keep it Vertical
    // Global angle sum must be -90 (pointing down)
    // shoulder + elbow + gripper = 0 (relative) -> geometric logic:
    // We need the sum of joint angles to counteract rotations.
    var gripperDeg = 180 - (shoulderDeg + elbowDeg);

    return {
        lower: shoulderDeg,
        upper: elbowDeg,
        gripper: gripperDeg
    };
}

function render() {
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    gl.uniformMatrix4fv(projectionMatrixLoc, false, flatten(projectionMatrix));

    modelViewMatrix = mat4();

    modelViewMatrix = mult(modelViewMatrix, rotate(20, [1, 0, 0])); // Slight tilt down to see depth
    modelViewMatrix = mult(modelViewMatrix, rotate(cameraAngle, [0, 1, 0])); // User rotation

    modelViewMatrix = mult(modelViewMatrix, rotate(theta.base, [0, 1, 0]));
    base();

    // Lower Arm
    modelViewMatrix = mult(modelViewMatrix, translate(0.0, BASE_HEIGHT, 0.0));
    modelViewMatrix = mult(modelViewMatrix, rotate(theta.lowerArm, [0, 0, 1]));
    lowerArm();

    // 3. Upper Arm
    modelViewMatrix = mult(modelViewMatrix, translate(0.0, LOWER_ARM_HEIGHT, 0.0));
    modelViewMatrix = mult(modelViewMatrix, rotate(theta.upperArm, [0, 0, 1]));
    upperArm();

    // 4. Gripper Base
    // CHANGED: Subtracting 1.0 from the height lowers the gripper relative to the arm
    modelViewMatrix = mult(modelViewMatrix, translate(0.0, UPPER_ARM_HEIGHT - 1.0, 0.0));
    modelViewMatrix = mult(modelViewMatrix, rotate(theta.gripper, [0, 1, 0]));
    drawGripper();
    // Save Gripper Base Position
    pushMatrix();

    // 5. Left Finger
    modelViewMatrix = mult(modelViewMatrix, translate(0.0, GRIPPER_BASE_HEIGHT, GRIPPER_BASE_WIDTH / -2));
    modelViewMatrix = mult(modelViewMatrix, rotate(theta.lowerFinger, [-1, 0, 0])); // Rotate Left Finger
    drawLowerFinger();

    modelViewMatrix = mult(modelViewMatrix, translate(0.0, LOWER_FINGER_HEIGHT, 0.0));
    modelViewMatrix = mult(modelViewMatrix, rotate(theta.upperFinger, [-1, 0, 0]));
    drawUpperFinger();

    // 6. Right Finger
    popMatrix(); // Restore to Gripper Base
    pushMatrix();

    modelViewMatrix = mult(modelViewMatrix, translate(0.0, GRIPPER_BASE_HEIGHT, GRIPPER_BASE_WIDTH / 2));
    modelViewMatrix = mult(modelViewMatrix, rotate(theta.lowerFinger, [1, 0, 0])); // Rotate Right Finger
    drawLowerFinger();

    modelViewMatrix = mult(modelViewMatrix, translate(0.0, LOWER_FINGER_HEIGHT, 0.0));
    modelViewMatrix = mult(modelViewMatrix, rotate(theta.upperFinger, [1, 0, 0]));
    drawUpperFinger();

    popMatrix(); // Restore to Gripper Base

    // 7. Held Object
    if (objectInfo.isHeld) {
        pushMatrix();
        modelViewMatrix = mult(modelViewMatrix, translate(0.0, 2.5, 0.0)); // Center in hand
        drawObject();
        popMatrix();
    }

    // 8. World Object (if not held)
    if (!objectInfo.isHeld) {
        pushMatrix();
        modelViewMatrix = mat4();
        // Adjust Y to sit on floor: -2 + 1 = -1
        modelViewMatrix = mult(modelViewMatrix, translate(objectInfo.position[0], objectInfo.position[1] + objectInfo.height / 2, objectInfo.position[2]));
        drawObject();
        popMatrix();
    }

    // 9. Target Shadow
    pushMatrix();
    modelViewMatrix = mat4();
    modelViewMatrix = mult(modelViewMatrix, translate(targetPosition[0], targetPosition[1] - 1.0, targetPosition[2]));
    drawTargetShadow();
    popMatrix();

    requestAnimationFrame(render);
}

function resetScene() {
    isAnimating = false;
    keyframes = [];
    currentStep = 0;

    var stopBtn = document.getElementById("stopBtn");
    if (stopBtn) stopBtn.innerText = "Stop";

    // 1. Reset Object to starting position (Right side)
    objectInfo.position = vec3(10.0, -2.0, 0.0);
    objectInfo.isHeld = false;

    // 2. Reset Target/Shadow to default drop position (Left side)
    targetPosition = vec3(-10.0, -2.0, 0.0);

    // Update Target Sliders in HTML to match
    var ts = document.getElementById("targetSlider");
    if (ts) ts.value = -14.0;
    var tsy = document.getElementById("targetSliderY");
    if (tsy) tsy.value = -2.0;

    // 3. Reset Arm to Home position
    theta = {
        base: 0,
        lowerArm: 0,
        upperArm: 0,
        gripper: 0,
        lowerFinger: -30,
        upperFinger: 15,
    };

    // 4. Update Arm Sliders and Draw
    updateSliders();
    render(); // <--- CRITICAL: Forces visual update immediately
}

function toggleAnimation() {
    isAnimating = !isAnimating;

    var stopBtn = document.getElementById("stopBtn");
    var resetBtn = document.getElementById("resetBtn");

    if (isAnimating) {
        // RESUME
        if (stopBtn) stopBtn.innerText = "Stop";
        if (resetBtn) resetBtn.disabled = true;
        playStep(); // Continue from where we left off
    } else {
        // PAUSE
        if (stopBtn) stopBtn.innerText = "Continue";
        if (resetBtn) resetBtn.disabled = false;
        // Loop will stop automatically in animate()
    }
}

function runSequence() {
    isAnimating = true;

    document.getElementById("targetSlider").disabled = true;
    document.getElementById("targetSliderY").disabled = true;
    document.getElementById("resetBtn").disabled = true;

    // Targeted Keyframes
    // Object is at (14, -2, 0).

    // Reset Object Position and State ensuring it starts at the beginning
    objectInfo.position = vec3(10.0, -2.0, 0.0);
    objectInfo.isHeld = false;

    // --- CALCULATE KEYFRAMES USING IK ---

    // 1. Pickup Coordinates (Right Side, Fixed at x=10)
    var pickX = 10.0;
    var pickY = -2.0;

    // Approach height (Hover)
    var pickHoverY = pickY + 4.0;

    var ikPickApproach = solveIK(pickX, pickHoverY); // Hover above object
    var ikPick = solveIK(pickX, pickY);              // Grasp object

    // 2. Drop Coordinates (User Defined Target)
    var tX = targetPosition[0];
    var tY = targetPosition[1];
    var dropHoverY = tY + 4.0;

    // Base rotation logic: 
    // If target is on Left (negative X), Base=180. If Right, Base=0.
    // NOTE: solveIK assumes we are working in the plane of the arm (2D). 
    // runSequence handles the base rotation to get the arm to that plane.
    var baseDrop = (tX >= 0) ? 0 : 180;

    var ikDropApproach = solveIK(tX, dropHoverY);
    var ikDrop = solveIK(tX, tY);

    keyframes = [
        // 1. Initial Home (0,0,0)
        { base: 0, lowerArm: 0, upperArm: 0, gripper: 0, lowerFinger: -30, upperFinger: 15, duration: 1000 },

        // 2. Approach Pickup (Hover)
        { base: 0, lowerArm: ikPickApproach.lower, upperArm: ikPickApproach.upper, gripper: ikPickApproach.gripper, lowerFinger: -30, upperFinger: 15, duration: 2000 },

        // 3. Descend to Pickup
        { base: 0, lowerArm: ikPick.lower, upperArm: ikPick.upper, gripper: ikPick.gripper, lowerFinger: -30, upperFinger: 15, duration: 1500 },

        // 4. Grip
        { base: 0, lowerArm: ikPick.lower, upperArm: ikPick.upper, gripper: ikPick.gripper, lowerFinger: -5, upperFinger: 5, action: 1, duration: 1000 },

        // 5. Lift Object (Go back to Hover)
        { base: 0, lowerArm: ikPickApproach.lower, upperArm: ikPickApproach.upper, gripper: ikPickApproach.gripper, lowerFinger: -5, upperFinger: 5, duration: 1500 },

        // 6. Rotate Base to Target Side (Carry Pose - can be 'Home' or 'Hover')
        // We'll transition directly to the "Drop Approach" angles but rotating the base first
        { base: baseDrop, lowerArm: 0, upperArm: 0, gripper: 0, lowerFinger: -5, upperFinger: 5, duration: 2500 },

        // 7. Approach Drop (Hover)
        { base: baseDrop, lowerArm: ikDropApproach.lower, upperArm: ikDropApproach.upper, gripper: ikDropApproach.gripper, lowerFinger: -5, upperFinger: 5, duration: 2000 },

        // 8. Descend to Drop
        { base: baseDrop, lowerArm: ikDrop.lower, upperArm: ikDrop.upper, gripper: ikDrop.gripper, lowerFinger: -5, upperFinger: 5, duration: 1500 },

        // 9. Release
        { base: baseDrop, lowerArm: ikDrop.lower, upperArm: ikDrop.upper, gripper: ikDrop.gripper, lowerFinger: -30, upperFinger: 15, action: 2, duration: 1000 },

        // 10. Return Home
        { base: 0, lowerArm: 0, upperArm: 0, gripper: 0, lowerFinger: -30, upperFinger: 15, duration: 2500 }
    ];

    currentStep = 0;
    playStep();
}

function playStep() {
    if (!isAnimating) return; // Stop check

    if (currentStep >= keyframes.length) {
        isAnimating = false;
        document.getElementById("targetSlider").disabled = false;
        document.getElementById("targetSliderY").disabled = false;
        document.getElementById("resetBtn").disabled = false;
        var stopBtn = document.getElementById("stopBtn");
        if (stopBtn) stopBtn.innerText = "Stop";
        return;
    }

    var target = keyframes[currentStep];
    var startState = {
        base: parseFloat(theta.base),
        lowerArm: parseFloat(theta.lowerArm),
        upperArm: parseFloat(theta.upperArm),
        gripper: parseFloat(theta.gripper),
        lowerFinger: parseFloat(theta.lowerFinger),
        upperFinger: parseFloat(theta.upperFinger)
    };

    var startTime = Date.now();

    function animate() {
        if (!isAnimating) return; // Stop check

        var now = Date.now();
        var elapsed = now - startTime;
        var t = Math.min(elapsed / target.duration, 1.0);

        // Interpolate angles
        theta.base = startState.base + (target.base - startState.base) * t;
        theta.lowerArm = startState.lowerArm + (target.lowerArm - startState.lowerArm) * t;
        theta.upperArm = startState.upperArm + (target.upperArm - startState.upperArm) * t;
        theta.gripper = startState.gripper + (target.gripper - startState.gripper) * t;
        theta.lowerFinger = startState.lowerFinger + (target.lowerFinger - startState.lowerFinger) * t;
        theta.upperFinger = startState.upperFinger + (target.upperFinger - startState.upperFinger) * t;

        updateSliders();
        render();

        if (t < 1.0) {
            requestAnimationFrame(animate);
        } else {
            // Action at end of step
            if (target.action === 1) { // Grab
                objectInfo.isHeld = true;
            } else if (target.action === 2) { // Release
                objectInfo.isHeld = false;
                objectInfo.position = vec3(targetPosition[0], targetPosition[1], targetPosition[2]);
            }

            currentStep++;
            playStep(); // Next step
        }
    }

    animate();

}

function updateSliders() {
    // Update HTML sliders to match current theta
    if (document.getElementById("slider1")) document.getElementById("slider1").value = theta.base;
    if (document.getElementById("slider2")) document.getElementById("slider2").value = theta.lowerArm;
    if (document.getElementById("slider3")) document.getElementById("slider3").value = theta.upperArm;
    if (document.getElementById("gripperSlider")) document.getElementById("gripperSlider").value = theta.gripper;
    if (document.getElementById("lowerFingerSlider")) document.getElementById("lowerFingerSlider").value = theta.lowerFinger;
    if (document.getElementById("upperFingerSlider")) document.getElementById("upperFingerSlider").value = theta.upperFinger;
}

function configInput() {
    // Mouse click on canvas for Target
    canvas.addEventListener("mousedown", function (event) {
        if (isAnimating) return;
        var rect = canvas.getBoundingClientRect();
        var x = event.clientX - rect.left;
        var y = event.clientY - rect.top;
        var tX = (x / rect.width) * 40 - 20;
        var tY = 30 - (y / rect.height) * 40;

        targetPosition = vec3(tX, tY, 0.0);

        var ts = document.getElementById("targetSlider");
        if (ts) ts.value = tX;
        var tsy = document.getElementById("targetSliderY");
        if (tsy) tsy.value = tY;
    });

    document.getElementById("slider1").oninput = function (event) {
        theta.base = parseFloat(event.target.value);
        render();
    };

    // Lower Arm Angle
    document.getElementById("slider2").oninput = function (event) {
        theta.lowerArm = parseFloat(event.target.value);
        render();
    };

    // Upper Arm Angle
    document.getElementById("slider3").oninput = function (event) {
        theta.upperArm = parseFloat(event.target.value);
        render();
    };

    // Gripper Rotation
    document.getElementById("gripperSlider").oninput = function (event) {
        theta.gripper = parseFloat(event.target.value);
        render();
    };

    // Lower Finger
    document.getElementById("lowerFingerSlider").oninput = function (event) {
        theta.lowerFinger = parseFloat(event.target.value);
        render();
    };

    // Upper Finger
    document.getElementById("upperFingerSlider").oninput = function (event) {
        theta.upperFinger = parseFloat(event.target.value);
        render();
    };

    // 4. Target Position Sliders
    document.getElementById("targetSlider").oninput = function (event) {
        targetPosition[0] = parseFloat(event.target.value);
        render(); // Optional: render immediately if you want to see shadow move
    };

    document.getElementById("targetSliderY").oninput = function (event) {
        targetPosition[1] = parseFloat(event.target.value);
        render();
    };

    // 5. Buttons
    var runBtn = document.getElementById("runSequenceBtn");
    if (runBtn) {
        runBtn.onclick = function () {
            if (!isAnimating) runSequence();
        };
    }

    var stopBtn = document.getElementById("stopBtn");
    if (stopBtn) {
        stopBtn.onclick = function () {
            toggleAnimation();
        }
    }

    var resetBtn = document.getElementById("resetBtn");
    if (resetBtn) {
        resetBtn.onclick = function () {
            resetScene();
        };
    }
}

window.addEventListener("keydown", function (event) {
    updateSliders();
    switch (event.key) {
        case "a": // Base rotate left
        case "A":
            if (theta.base < 180) {
                theta.base += 1;
            }
            break;
        case "d": // Base rotate right
        case "D":
            if (theta.base > -180) {
                theta.base -= 1;
            }
            break;
        case "w": // Lower arm up
        case "W":
            if (theta.lowerArm < 90) {
                theta.lowerArm += 1;
            }
            break;
        case "s": // Lower arm down
        case "S":
            if (theta.lowerArm > -90) {
                theta.lowerArm -= 1;
            }
            break;
        case "q": // Upper arm up
        case "Q":
            if (theta.upperArm > -90) {
                theta.upperArm -= 1;
            }
            break;
        case "e": // Upper arm down
        case "E":
            if (theta.upperArm < 90) {
                theta.upperArm += 1;
            }
            break;
        case "j": // Gripper rotate left
        case "J":
            if (theta.gripper < 180) {
                theta.gripper += 1;
            }
            break;
        case "l": // Gripper rotate right
        case "L":
            if (theta.gripper > -180) {
                theta.gripper -= 1;
            }
            break;
        case "u": // Open lower finger
        case "U":
            if (theta.lowerFinger > -90) {
                theta.lowerFinger -= 1;
            }
            break;
        case "i": // Close lower finger
        case "I":
            if (theta.lowerFinger < -15) {
                theta.lowerFinger += 1;
            }
            break;
        case "o": // Open upper finger
        case "O":
            if (theta.upperFinger > 0) {
                theta.upperFinger -= 1;
            }
            break;
        case "p": // Close upper finger
        case "P":
            if (theta.upperFinger < 25) {
                theta.upperFinger += 1;
            }
            break;
    }
    render();
});