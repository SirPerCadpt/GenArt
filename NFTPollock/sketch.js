let img;

let cnv;
let imageName = 'lisboa1.jpg';

function preload() {

    img = loadImage(`./ImagesToProcess/${imageName}`); //select image that you want

}

function setup() {

    cnv = createCanvas(img.width, img.height);

    let newCanvasX = (windowWidth - img.width) / 2;

    let newCanvasY = (windowHeight - img.height) / 2;

    cnv.position(newCanvasX, newCanvasY);

    for (let col = 0; col < img.width; col += 2) {

        for (let row = 0; row < img.height; row += 2) {

            let posX = col;

            let posY = row;

            let c = img.get(posX, posY);

            push();

            translate(posX, posY);

            rotate(radians(random(360)));

            noFill();

            //fill(color(c));

            stroke(color(c));

            strokeWeight(random(2));

            //rotate(radians(random(360)));

            point(posX, posY);

            strokeWeight(random(5));

            curve(posX, posY, sin(posX) * random(-10), cos(posY) * sin(posX) * random(10), -sin(random(10)), 5, -cos(posY) * sin(posX) * random(15), cos(-posY) * sin(posX) * 10);

            //curve(posX, posY, sin(posX) * random(-80), cos(posY) * sin(posX) * random(10), -cos(random(75)),

            //random(cos(-10) * posX), -cos(posY) * sin(posX) * random(140), cos(-posY) * sin(posX) * 90), cos(posX) * 90 * sin(-posY) /5;
            if(row % 25 == 0){
                rotate(radians(random(360)));
                strokeWeight(random(3));
                curve(posX-25, posY-25, sin(posX) * random(-45), cos(posY) * sin(posX) * random(50), -sin(random(30)), 20, -cos(posY) * sin(posX) * random(50), cos(-posY) * sin(posX) * 10);
            }

            pop();

        }

    }

}

function keyPressed() {

    if (key === 's') {

        saveCanvas(`./ResultImages/${imageName}`);

    }

}