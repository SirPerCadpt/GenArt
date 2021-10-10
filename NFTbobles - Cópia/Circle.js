class Circle {

  constructor(x, y, c) {
    this.x = x;
    this.y = y;
    this.r = 1;
    this.growing = true;
    this.color = c;
    this.form = random(Object.values({
      "Triangle" : 0,
      "Circular" : 1,
      "X" : 2,
      "Square" : 3
    }));
  }

  show() {
    //stroke(255);
    //strokeWeight(2);
    //noStroke();
    let Form = {
      "Triangle" : 0,
      "Circular" : 1,
      "X" : 2,
      "Square" : 3
    }
    noFill();
    strokeWeight(4);
    stroke(this.color[0], this.color[1], this.color[2]);
    //ellipse(this.x, this.y, this.r * 2, this.r * 2);

    console.log("entered",this.form);

    switch(this.form){
      case Form.Triangle:
        //triangle(this.x - this.r * cos(0),this.y - this.r * sin(0),this.x + this.r*cos(0),this.y + sin(0),this.x + this.r*cos(90),this.y + this.r*sin(90));
        triangle(this.x - this.r * cos(0),this.y - this.r * sin(0),
        this.x + this.r*cos(0), this.y + this.r*sin(0),
        this.x ,this.y - 2*this.r*sin(90));
        break;
        case Form.Circular:
          ellipse(this.x, this.y, this.r, this.r);
        break;
        case Form.Square:
          rect(this.x - this.r/2, this.y - this.r/2, this.r, this.r);
        break;
        case Form.X:
          line(this.x-this.r/2,this.y - this.r/2,this.x + this.r/2, this.y + this.r/2);
          line(this.x-this.r/2,this.y + this.r/2,this.x + this.r/2, this.y - this.r/2);
          console.log("entered",this.form);
      default:
        break;
    }
    this.r = this.r;

  }

  grow() {
    if (this.growing)
      this.r += 0.05;


  }

  touchOnWindowEdges() {
    return this.x + this.r >= width || this.x - this.r <= 0 ||
      this.y + this.r > height || this.y - this.r <= 0;
  }

}
