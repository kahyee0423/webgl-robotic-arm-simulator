"use strict";

var canvas, gl, program;
var points = [];
var colors = [];
var posBuffer, colBuffer;
var modelViewMatrixLoc, projectionMatrixLoc;
var modelViewMatrix, projectionMatrix;
var modelViewStack = [];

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
var GRIPPER_PALM_WIDTH = 2.5;
var GRIPPER_PALM_HEIGHT = 1.0;
var LOWER_FINGER_WIDTH = 0.5;
var LOWER_FINGER_HEIGHT = 1.5;
var UPPER_FINGER_WIDTH = 0.5;
var UPPER_FINGER_HEIGHT = 4;

window.onload = function init() {
    generateGeometry();
    getUIElement();
    configWebGL();
    render();
};

// Object parameters
var objectInfo = {
    position: vec3(14.0, -2.0, 0.0), // Initial position on floor
    isHeld: false,
    width: 2.0,
    height: 2.0,
    depth: 2.0
};

var targetPosition = vec3(-14.0, -2.0, 0.0); // Default drop target

var isAnimating = false;


function configWebGL() {
    canvas = document.getElementById("gl-canvas");
    gl = canvas.getContext("webgl") || canvas.getContext("experimental-webgl");
    if (!gl) {
        alert("WebGL not supported");
        return;
    }

    canvas.addEventListener("mousedown", function (event) {
        var rect = canvas.getBoundingClientRect();
        var x = event.clientX - rect.left;
        var y = event.clientY - rect.top;

        // Canvas is 512x512
        // Ortho is -20 to 20 (Width 40)
        // Ortho Y is -10 to 20 (Height 30)

        // x_world = (x / 512) * 40 - 20
        var tX = (x / 512) * 40 - 20;

        // y_world = 20 - (y / 512) * 30
        var tY = 20 - (y / 512) * 30;

        // Set target X and Y
        targetPosition = vec3(tX, tY, 0.0);

        // Sync sliders
        var targetSlider = document.getElementById("targetSlider");
        if (targetSlider) targetSlider.value = tX;

        var targetSliderY = document.getElementById("targetSliderY");
        if (targetSliderY) targetSliderY.value = tY;

        render();
    });

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(1.0, 1.0, 1.0, 1.0);
    gl.enable(gl.DEPTH_TEST);

    program = initShaders(gl, "vertex-shader", "fragment-shader");
    gl.useProgram(program);

    posBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, flatten(points), gl.STATIC_DRAW);

    var vPosition = gl.getAttribLocation(program, "vPosition");
    gl.vertexAttribPointer(vPosition, 3, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(vPosition);

    colBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, colBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, flatten(colors), gl.STATIC_DRAW);

    var vColor = gl.getAttribLocation(program, "vColor");
    gl.vertexAttribPointer(vColor, 4, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(vColor);

    modelViewMatrixLoc = gl.getUniformLocation(program, "modelViewMatrix");
    projectionMatrixLoc = gl.getUniformLocation(program, "projectionMatrix");
}

function getUIElement() {
    var baseSlider = document.getElementById("baseSlider");
    var lowerSlider = document.getElementById("lowerSlider");
    var upperSlider = document.getElementById("upperSlider");
    var gripperSlider = document.getElementById("gripperSlider");
    var lowerFingerSlider = document.getElementById("lowerFingerSlider");
    var targetSlider = document.getElementById("targetSlider");
    var targetSliderY = document.getElementById("targetSliderY");
    var runBtn = document.getElementById("runSequenceBtn");
    var resetBtn = document.getElementById("resetBtn");

    if (baseSlider) {
        baseSlider.oninput = function (event) {
            theta.base = parseFloat(event.target.value);
            render();
        };
    }

    if (lowerSlider) {
        lowerSlider.oninput = function (event) {
            theta.lowerArm = parseFloat(event.target.value);
            render();
        };
    }

    if (upperSlider) {
        upperSlider.oninput = function (event) {
            theta.upperArm = parseFloat(event.target.value);
            render();
        };
    }

    if (gripperSlider) {
        gripperSlider.oninput = function (event) {
            theta.gripper = parseFloat(event.target.value);
            render();
        };
    }

    if (lowerFingerSlider) {
        lowerFingerSlider.oninput = function (event) {
            theta.lowerFinger = parseFloat(event.target.value);
            render();
        };
    }

    if (upperFingerSlider) {
        upperFingerSlider.oninput = function (event) {
            theta.upperFinger = parseFloat(event.target.value);
            render();
        };
    }

    if (targetSlider) {
        targetSlider.oninput = function (event) {
            targetPosition[0] = parseFloat(event.target.value);
            render();
        };
    }

    if (targetSliderY) {
        targetSliderY.oninput = function (event) {
            targetPosition[1] = parseFloat(event.target.value);
            render();
        };
    }

    if (runBtn) {
        runBtn.onclick = function () {
            if (!isAnimating) {
                runSequence();
            }
        };
    }

    var resetBtn = document.getElementById("resetBtn");
    if (resetBtn) {
        resetBtn.onclick = function () {
            resetScene();
        };
    }
}

function generateGeometry() {
    colorCube();
    blueObjectCube();
}

function blueObjectCube() {
    quad(1, 0, 3, 2, vec4(0.4, 0.6, 1.0, 1.0));
    quad(2, 3, 7, 6, vec4(0.3, 0.5, 1.0, 1.0));
    quad(3, 0, 4, 7, vec4(0.5, 0.7, 1.0, 1.0));
    quad(6, 5, 1, 2, vec4(0.2, 0.6, 1.0, 1.0));
    quad(4, 5, 6, 7, vec4(0.3, 0.4, 0.9, 1.0));
    quad(5, 4, 0, 1, vec4(0.4, 0.5, 1.0, 1.0));
}

function colorCube() {
    quad(1, 0, 3, 2);
    quad(2, 3, 7, 6);
    quad(3, 0, 4, 7);
    quad(6, 5, 1, 2);
    quad(4, 5, 6, 7);
    quad(5, 4, 0, 1);
}

function quad(a, b, c, d, colorOverride) {
    var vertices = [
        vec3(-0.5, -0.5, 0.5),
        vec3(-0.5, 0.5, 0.5),
        vec3(0.5, 0.5, 0.5),
        vec3(0.5, -0.5, 0.5),
        vec3(-0.5, -0.5, -0.5),
        vec3(-0.5, 0.5, -0.5),
        vec3(0.5, 0.5, -0.5),
        vec3(0.5, -0.5, -0.5)
    ];

    var vertexColors = [
        vec4(0.0, 0.0, 0.0, 1.0), // black
        vec4(1.0, 0.0, 0.0, 1.0), // red
        vec4(1.0, 1.0, 0.0, 1.0), // yellow
        vec4(0.0, 1.0, 0.0, 1.0), // green
        vec4(0.0, 0.0, 1.0, 1.0), // blue
        vec4(1.0, 0.0, 1.0, 1.0), // magenta
        vec4(0.0, 1.0, 1.0, 1.0), // cyan
        vec4(1.0, 1.0, 1.0, 1.0)  // white
    ];

    var indices = [a, b, c, a, c, d];

    for (var i = 0; i < indices.length; ++i) {
        points.push(vertices[indices[i]]);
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

function drawBase() {
    modelViewMatrix = mult(modelViewMatrix, rotate(theta.base, [0, 1, 0]));
    pushMatrix(); // Save state (the center of rotation)

    var instanceMatrix = mult(modelViewMatrix, scalem(BASE_WIDTH, BASE_HEIGHT, BASE_WIDTH));

    gl.uniformMatrix4fv(modelViewMatrixLoc, false, flatten(instanceMatrix));
    gl.drawArrays(gl.TRIANGLES, 0, 36); // Draw all points

    popMatrix();
}

function drawLowerArm() {
    // Move to top of base
    modelViewMatrix = mult(modelViewMatrix, translate(0.0, BASE_HEIGHT / 2, 0.0));
    // To rotate lower arm at its joint (Z-axis)
    modelViewMatrix = mult(modelViewMatrix, rotate(theta.lowerArm, [0, 0, 1]));
    // To ensure rotation occurs at pivot
    modelViewMatrix = mult(modelViewMatrix, translate(0.0, LOWER_ARM_HEIGHT / 2, 0.0));
    pushMatrix(); // Save state

    var instanceMatrix = mult(modelViewMatrix, scalem(LOWER_ARM_WIDTH, LOWER_ARM_HEIGHT, LOWER_ARM_WIDTH));

    gl.uniformMatrix4fv(modelViewMatrixLoc, false, flatten(instanceMatrix));
    gl.drawArrays(gl.TRIANGLES, 0, 36);

    popMatrix();
}

function drawUpperArm() {
    // Move to top of lower arm
    modelViewMatrix = mult(modelViewMatrix, translate(0.0, LOWER_ARM_HEIGHT / 2, 0.0));
    // To rotate upper arm at its joint (Z-axis)
    modelViewMatrix = mult(modelViewMatrix, rotate(theta.upperArm, [0, 0, 1]));
    // To ensure rotation occurs at pivot
    modelViewMatrix = mult(modelViewMatrix, translate(0.0, UPPER_ARM_HEIGHT / 2, 0.0));
    pushMatrix(); // Save state

    var instanceMatrix = mult(modelViewMatrix, scalem(UPPER_ARM_WIDTH, UPPER_ARM_HEIGHT, UPPER_ARM_WIDTH));
    gl.uniformMatrix4fv(modelViewMatrixLoc, false, flatten(instanceMatrix));
    gl.drawArrays(gl.TRIANGLES, 0, 36);

    popMatrix();
    drawGripper(); // Draw child: gripper base
}

function drawGripper() {
    // Move to top of upper arm
    modelViewMatrix = mult(modelViewMatrix, translate(0.0, UPPER_ARM_HEIGHT / 2, 0.0));
    // To rotate gripper base (Y-axis)
    modelViewMatrix = mult(modelViewMatrix, rotate(theta.gripper, [0, 1, 0]));
    // To ensure rotation occurs at pivot
    modelViewMatrix = mult(modelViewMatrix, translate(0.0, GRIPPER_PALM_HEIGHT / 2, 0.0));
    pushMatrix();

    var palmMatrix = mult(modelViewMatrix, scalem(GRIPPER_PALM_WIDTH, GRIPPER_PALM_HEIGHT, GRIPPER_PALM_WIDTH));
    gl.uniformMatrix4fv(modelViewMatrixLoc, false, flatten(palmMatrix));
    gl.drawArrays(gl.TRIANGLES, 0, 36);


    drawLowerFinger(GRIPPER_PALM_WIDTH / -2, -1); // Left lower finger 
    drawLowerFinger(GRIPPER_PALM_WIDTH / 2, 1); // Right lower finger

    if (objectInfo.isHeld) {
        drawObjectHeld();
    }

    popMatrix();
}

function drawLowerFinger(position, rotateDirection) {
    pushMatrix();
    // Move along Z for finger position
    modelViewMatrix = mult(modelViewMatrix, translate(0.0, 0.0, position));
    // To rotate lower finger (X-axis)
    modelViewMatrix = mult(modelViewMatrix, rotate(theta.lowerFinger, [rotateDirection, 0, 0]));
    modelViewMatrix = mult(modelViewMatrix, translate(0.0, LOWER_FINGER_HEIGHT / 2, 0.0));

    var fingerMatrix = mult(modelViewMatrix, scalem(LOWER_FINGER_WIDTH, LOWER_FINGER_HEIGHT, LOWER_FINGER_WIDTH));

    gl.uniformMatrix4fv(modelViewMatrixLoc, false, flatten(fingerMatrix));
    gl.drawArrays(gl.TRIANGLES, 0, 36);

    //  Move to top of lower finger to draw upper finger
    modelViewMatrix = mult(modelViewMatrix, translate(0.0, LOWER_FINGER_HEIGHT / 2, 0.0));

    drawUpperFinger(rotateDirection); // Draw child: upper finger

    popMatrix();
}

function drawUpperFinger(rotateDirection) {
    pushMatrix();
    // To rotate upper finger (X-axis)
    modelViewMatrix = mult(modelViewMatrix, rotate(theta.upperFinger, [rotateDirection, 0, 0]));
    modelViewMatrix = mult(modelViewMatrix, translate(0.0, UPPER_FINGER_HEIGHT / 2, 0.0));

    var fingerMatrix = mult(modelViewMatrix, scalem(UPPER_FINGER_WIDTH, UPPER_FINGER_HEIGHT, UPPER_FINGER_WIDTH));

    gl.uniformMatrix4fv(modelViewMatrixLoc, false, flatten(fingerMatrix));
    gl.uniformMatrix4fv(modelViewMatrixLoc, false, flatten(fingerMatrix));
    gl.drawArrays(gl.TRIANGLES, 0, 36);

    popMatrix();
}

function drawObject() {
    pushMatrix();

    if (objectInfo.isHeld) {
        // Handled in drawGripper
    } else {
        // Reset to Identity to draw in World Space
        modelViewMatrix = mat4();
        modelViewMatrix = mult(modelViewMatrix, translate(objectInfo.position[0], objectInfo.position[1] + objectInfo.height / 2, objectInfo.position[2]));
        var instanceMatrix = mult(modelViewMatrix, scalem(objectInfo.width, objectInfo.height, objectInfo.depth));
        gl.uniformMatrix4fv(modelViewMatrixLoc, false, flatten(instanceMatrix));
        gl.drawArrays(gl.TRIANGLES, 36, 36);
    }

    popMatrix();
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

function drawTarget() {
    pushMatrix();
    // Shadow style: Flat, dark grey

    // Override color to Grey
    var vColor = gl.getAttribLocation(program, "vColor");
    gl.disableVertexAttribArray(vColor);
    gl.vertexAttrib4fv(vColor, [0.3, 0.3, 0.3, 1.0]);

    // Shadow at target Y - Height/2 (Bottom of object)
    // Wait, object center is at targetPosition[1]. Height is 2. So bottom is Y-1.
    // If we want the target to be the CENTER of the object, then bottom is Y-1.
    // Previous logic was (targetX, -2.01). Object center was -2.0. Bottom was -3.0.
    // But object center in drawObject uses Y + Height/2 translation?
    // Let's check drawObject: translate(pos[0], pos[1] + height/2, pos[2]).
    // So pos is the BOTTOM-CENTER? No.
    // "Initial position on floor" was (14, -2, 0).
    // drawObject used (14, -2 + 1, 0) = (14, -1, 0).
    // scalem(2, 2, 2). Center y=-1. Extent y=0 to y=-2.
    // Wait, if Center Y=-1, and height 2, range is 0 to -2.
    // The base sits on Y=0? 
    // BASE_HEIGHT=2. drawBase translates (0, 1, 0) then scales (5, 2, 5). 
    // Center at Y=1. Extent Y=0 to Y=2.
    // So "Floor" is Y=0.
    // Previous fix put object at Y=-2. So it was below floor?
    // User said "cube needs to be lower".
    // If I clicked floor (-2), I expected shadow at -2.
    // Let's assume targetPosition is the intended CENTER of the object.
    // Shadow should be at targetPosition[1] - 1.0 (Bottom face).

    modelViewMatrix = mult(modelViewMatrix, translate(targetPosition[0], targetPosition[1] - 1.0, targetPosition[2]));
    var instanceMatrix = mult(modelViewMatrix, scalem(objectInfo.width, 0.1, objectInfo.depth));

    gl.uniformMatrix4fv(modelViewMatrixLoc, false, flatten(instanceMatrix));
    gl.drawArrays(gl.TRIANGLES, 0, 36);

    // Re-enable vertex attribute array for color for subsequent draws
    gl.enableVertexAttribArray(vColor);
    popMatrix();
}

function solveIK(targetX, targetY) {
    // 2-Link Planar IK
    // Shoulder Pivot at World (0, 1.0, 0) -> Base Height/2
    var pivotY = 1.0;
    var dy = targetY - pivotY;
    var dx = Math.abs(targetX); // Working in 2D plane

    // Lengths
    var L1 = 6.0; // Lower Arm Height
    var L2 = 7.0; // Upper Arm (6) + part of gripper offset to object center?
    // Object center is -2.0. Base is 0. 
    // If arm is straight down: Shoulder(1) -> Elbow(-5) -> Wrist(-11).
    // Reach is around 12-14?
    // Let's deduce L2 from a known configuration or tweak.
    // Visual check: Upper(6) + Gripper(1) + Finger/Hold(2.5) ~ 9.5?
    // Let's try L2 = 9.0 (Calculated: 3+3+0.5+2.5 = 9.0)
    L2 = 9.0;

    var r = Math.sqrt(dx * dx + dy * dy);

    // Check reach
    if (r > L1 + L2) r = L1 + L2 - 0.01;

    // Alpha: Angle of vector to target
    var alpha = Math.atan2(dy, dx); // radians

    // Cosine Rule
    // r^2 = L1^2 + L2^2 - 2*L1*L2*cos(angle_elbow)
    // cos_elbow = (L1^2 + L2^2 - r^2) / (2*L1*L2)
    var cos_elbow = (L1 * L1 + L2 * L2 - r * r) / (2 * L1 * L2);
    if (cos_elbow > 1) cos_elbow = 1;
    if (cos_elbow < -1) cos_elbow = -1;

    var elbow_rad = Math.acos(cos_elbow); // Angle *inside* triangle at elbow

    // Shoulder angle components
    // L2^2 = L1^2 + r^2 - 2*L1*r*cos(beta)
    var cos_beta = (L1 * L1 + r * r - L2 * L2) / (2 * L1 * r);
    if (cos_beta > 1) cos_beta = 1;
    if (cos_beta < -1) cos_beta = -1;
    var beta = Math.acos(cos_beta);

    var shoulder_rad = alpha + beta; // Elbow UP configuration
    // Our arm: 0 deg is upright (Y-axis)? Or horizontal?
    // In drawLowerArm: rotate(theta.lowerArm).
    // Initial (0,0,0): Arm is Straight Up?
    // Let's check: drawLowerArm translate(0,1,0), rotate(0), draw(0,3,0). It goes UP.
    // So 0 degrees is UP (+Y).
    // atan2(dy, dx) gives angle from +X.
    // So if target is (10, 0), angle is 0.
    // We want angle from +Y (90 deg).
    // So theta_shoulder = 90 - (shoulder_rad * 180 / PI).
    // Or rather: (PI/2 - shoulder_rad)

    var theta1 = (Math.PI / 2 - shoulder_rad) * (180 / Math.PI);

    // Elbow angle:
    // Relative to Lower Arm.
    // Inside angle is elbow_rad.
    // If arm straight, angle is 0.
    // In our model, UpperArm is attached to Top of LowerArm.
    // If Lower stays, Upper rotates.
    // 0 deg => Upper extends straight up.
    // We want to bend "in".
    // Bending geometry: PI - elbow_rad?
    var theta2 = (Math.PI - elbow_rad) * (180 / Math.PI);

    return {
        lower: theta1,
        upper: theta2
    };
}

function render() {
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    projectionMatrix = ortho(-20, 20, -10, 20, -20, 20);
    //projectionMatrix = ortho(-12, 12, -16, 16, -12, 12);

    gl.uniformMatrix4fv(projectionMatrixLoc, false, flatten(projectionMatrix));

    modelViewMatrix = mat4();

    drawBase();
    drawLowerArm();
    drawUpperArm();

    // Draw object in world if not held
    if (!objectInfo.isHeld) {
        drawObject();
    }

    drawTarget();
}

function resetScene() {
    isAnimating = false;

    // Reset Object
    objectInfo.position = vec3(14.0, -2.0, 0.0);
    objectInfo.isHeld = false;

    // Reset Arm to Home
    theta = {
        base: 0,
        lowerArm: 0,
        upperArm: 0,
        gripper: 0,
        lowerFinger: -30,
        upperFinger: 15,
    };

    updateSliders();
    render();
}

function runSequence() {
    isAnimating = true;

    document.getElementById("targetSlider").disabled = true;
    document.getElementById("targetSliderY").disabled = true;
    document.getElementById("resetBtn").disabled = true;

    // Targeted Keyframes
    // Object is at (14, -2, 0).

    // Reset Object Position and State ensuring it starts at the beginning
    objectInfo.position = vec3(14.0, -2.0, 0.0);
    objectInfo.isHeld = false;

    // Calculate drop angles using IK
    var tX = targetPosition[0];
    var baseDrop = (tX >= 0) ? 0 : 180;

    // Target position for Grip Center
    var ikAngles = solveIK(tX, targetPosition[1]);
    var targetLower = ikAngles.lower;
    var targetUpper = ikAngles.upper;

    // Retracted (lift) angles
    // Lift should be higher than target. Max of (targetY + 4, 3.0)
    var liftHeight = Math.max(3.0, targetPosition[1] + 4.0);
    var ikLift = solveIK(tX, liftHeight);
    var liftLower = ikLift.lower;
    var liftUpper = ikLift.upper;

    // Ensure we lift HIGH enough between pick and drop.

    var keyframes = [
        // 0. Initial
        { base: 0, lowerArm: 0, upperArm: 0, gripper: 0, lowerFinger: -30, upperFinger: 15, duration: 1000 },
        // 1. Reach Above (Right side, fixed Object position 14)
        { base: 0, lowerArm: 45, upperArm: 45, gripper: 0, lowerFinger: -30, upperFinger: 15, duration: 1500 },
        // 2. Descend to object (Straightening wrist down)
        { base: 0, lowerArm: 45, upperArm: 45, gripper: 90, lowerFinger: -30, upperFinger: 15, duration: 1500 },
        // 3. Final Descend
        { base: 0, lowerArm: 60, upperArm: 60, gripper: 60, lowerFinger: -30, upperFinger: 15, duration: 1500 },
        // 4. Grip
        { base: 0, lowerArm: 60, upperArm: 60, gripper: 60, lowerFinger: -5, upperFinger: 5, action: 1, duration: 1000 },
        // 5. Lift
        { base: 0, lowerArm: 45, upperArm: 45, gripper: 90, lowerFinger: -5, upperFinger: 5, duration: 1500 },
        // 6. Be Neutral (carry)
        { base: 0, lowerArm: 0, upperArm: 0, gripper: 0, lowerFinger: -5, upperFinger: 5, duration: 1500 },
        // 7. Rotate to Target Side
        { base: baseDrop, lowerArm: 0, upperArm: 0, gripper: 0, lowerFinger: -5, upperFinger: 5, duration: 2500 },
        // 8. Reach Above (Drop side)
        { base: baseDrop, lowerArm: liftLower, upperArm: liftUpper, gripper: 90, lowerFinger: -5, upperFinger: 5, duration: 1500 },
        // 9. Lower to drop
        { base: baseDrop, lowerArm: targetLower, upperArm: targetUpper, gripper: 60, lowerFinger: -5, upperFinger: 5, duration: 2000 },
        // 10. Release
        { base: baseDrop, lowerArm: targetLower, upperArm: targetUpper, gripper: 60, lowerFinger: -30, upperFinger: 15, action: 2, duration: 1000 },
        // 11. Return Home
        { base: 0, lowerArm: 0, upperArm: 0, gripper: 0, lowerFinger: -30, upperFinger: 15, duration: 2500 }
    ];

    var currentStep = 0;

    function playStep() {
        if (currentStep >= keyframes.length) {
            isAnimating = false;
            document.getElementById("targetSlider").disabled = false;
            document.getElementById("targetSliderY").disabled = false;
            document.getElementById("resetBtn").disabled = false;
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

    playStep();
}

function render() {
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    projectionMatrix = ortho(-20, 20, -10, 20, -20, 20);
    //projectionMatrix = ortho(-12, 12, -16, 16, -12, 12);

    gl.uniformMatrix4fv(projectionMatrixLoc, false, flatten(projectionMatrix));

    modelViewMatrix = mat4();

    drawBase();
    drawLowerArm();
    drawUpperArm();

    // Draw object in world if not held
    if (!objectInfo.isHeld) {
        drawObject();
    }
}



function updateSliders() {
    // Update HTML sliders to match current theta
    if (document.getElementById("baseSlider")) document.getElementById("baseSlider").value = theta.base;
    if (document.getElementById("lowerSlider")) document.getElementById("lowerSlider").value = theta.lowerArm;
    if (document.getElementById("upperSlider")) document.getElementById("upperSlider").value = theta.upperArm;
    if (document.getElementById("gripperSlider")) document.getElementById("gripperSlider").value = theta.gripper;
    if (document.getElementById("lowerFingerSlider")) document.getElementById("lowerFingerSlider").value = theta.lowerFinger;
    if (document.getElementById("upperFingerSlider")) document.getElementById("upperFingerSlider").value = theta.upperFinger;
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
            if (theta.lowerFinger > -90){
                theta.lowerFinger -= 1;
            }
            break;
        case "i": // Close lower finger
        case "I":
            if (theta.lowerFinger < -15){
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