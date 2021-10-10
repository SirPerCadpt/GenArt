let circle;
let circles;
let img;
let c;

function preload() {
  img = loadImage("./ImagesToProcess/recruiter.jpg");
}

function setup() {
  c = createCanvas(img.width, img.height);
  circles = [];
 // circles.push(new Circle(200,200));
  loadPixels();
  //createLoop({duration:15,gif:true})

}
let fameCount = 0;
function draw() {
  //background(249,226,203);
  background(0);
  frameRate(20);

  var total = 5;
  var count = 0;
  var attempts = 0;

  while (count < total) {
    var newC = CreateNewCircle();
    if (newC !== null) {
      circles.push(newC);
      count++;
    }
    attempts++;
    if (attempts > 100) {
      noLoop();
      console.log('finished');
      break;
    }
  }
  
  
  
  
  
  for (var i = 0; i < circles.length; i++) {
    var circle = circles[i];

    if (circle.growing) {
      if (circle.touchOnWindowEdges()) {
        circle.growing = false;
      } else {
        for (var j = 0; j < circles.length; j++) {
          var other = circles[j];
          if (circle !== other) {
            var d = dist(circle.x, circle.y, other.x, other.y);
            var distance = circle.r + other.r;

            if (d - 2 < distance) {
              circle.growing = false;
              break;
            }
          }
        }
      }
    }
    
    
    circle.show();
    circle.grow();
  }

}


function keyPressed() {

  if (key === 's') {

      saveCanvas(`teste`);

  }

}

function CreateNewCircle(){
var x = random(width);
  var y = random(height);
  var valid = true;
  for (var i = 0; i < circles.length; i++) {
    var circle = circles[i];
    var d = dist(x, y, circle.x, circle.y);
    if (d < circle.r) {
      valid = false;
      break;
    }
  }
  if (valid) {
    let index = int(x) + int(y) * img.width;
    loadPixels();
    let col = img.get(x,y);
    return new Circle(x, y, col);
  } else {
    return null;
  }
}