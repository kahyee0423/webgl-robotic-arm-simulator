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
    lowerArm: 0
};

// Dimensions
var BASE_HEIGHT = 2.0;
var BASE_WIDTH = 5.0;
var LOWER_ARM_HEIGHT = 6.0;
var LOWER_ARM_WIDTH = 1.0;

window.onload = function init() {
    generateGeometry(); 
    getUIElement();
    configWebGL();
    render();
};

function configWebGL() {
    canvas = document.getElementById("gl-canvas");
    gl = canvas.getContext("webgl") || canvas.getContext("experimental-webgl");
    if (!gl) {
        alert("WebGL not supported");
        return;
    }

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

    if(baseSlider) {
        baseSlider.oninput = function(event) {
            theta.base = event.target.value;
            render(); 
        };
    }
    
    if(lowerSlider) {
        lowerSlider.oninput = function(event) {
            theta.lowerArm = event.target.value;
            render(); 
        };
    }
}

function generateGeometry() {
    colorCube();
}

function colorCube() {
    quad(1, 0, 3, 2);
    quad(2, 3, 7, 6);
    quad(3, 0, 4, 7);
    quad(6, 5, 1, 2);
    quad(4, 5, 6, 7);
    quad(5, 4, 0, 1);
}

function quad(a, b, c, d) {
    var vertices = [
        vec3(-0.5, -0.5,  0.5),
        vec3(-0.5,  0.5,  0.5),
        vec3( 0.5,  0.5,  0.5),
        vec3( 0.5, -0.5,  0.5),
        vec3(-0.5, -0.5, -0.5),
        vec3(-0.5,  0.5, -0.5),
        vec3( 0.5,  0.5, -0.5),
        vec3( 0.5, -0.5, -0.5)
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
        colors.push(vertexColors[a]); 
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

function render() {
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    projectionMatrix = ortho(-10, 10, -10, 10, -10, 10);
    gl.uniformMatrix4fv(projectionMatrixLoc, false, flatten(projectionMatrix));

    modelViewMatrix = mat4();

    drawBase();
    drawLowerArm();
}

function drawBase() {
    modelViewMatrix = mult(modelViewMatrix, rotate(theta.base, [0, 1, 0]));
    pushMatrix(); // Save state (the center of rotation)
    
    var instanceMatrix = mult(modelViewMatrix, scalem(BASE_WIDTH, BASE_HEIGHT, BASE_WIDTH));
    
    gl.uniformMatrix4fv(modelViewMatrixLoc, false, flatten(instanceMatrix));
    gl.drawArrays(gl.TRIANGLES, 0, points.length); // Draw all points

    popMatrix(); 
}

function drawLowerArm() {
    modelViewMatrix = mult(modelViewMatrix, translate(0.0, BASE_HEIGHT/2, 0.0));
    modelViewMatrix = mult(modelViewMatrix, rotate(theta.lowerArm, [0, 0, 1]));
    modelViewMatrix = mult(modelViewMatrix, translate(0.0, LOWER_ARM_HEIGHT/2, 0.0));
    pushMatrix(); // Save state
    
    var instanceMatrix = mult(modelViewMatrix, scalem(LOWER_ARM_WIDTH, LOWER_ARM_HEIGHT, LOWER_ARM_WIDTH));

    gl.uniformMatrix4fv(modelViewMatrixLoc, false, flatten(instanceMatrix));
    gl.drawArrays(gl.TRIANGLES, 0, points.length);

    popMatrix();
}
