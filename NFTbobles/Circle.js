

class Circle{
  
    constructor(x,y, c){
      this.x = x;
      this.y = y;
      this.r = 1;
      this.growing = true;
      this.color = c
    }
    
    show(){
      //stroke(255);
      //strokeWeight(2);
      noStroke();
      
      fill(this.color[0],this.color[1], this.color[2]);
      ellipse(this.x,this.y,this.r*2,this.r*2);
      
    }
    
    grow(){
      if(this.growing)
        this.r +=0.05;
      
      
    }
    
    touchOnWindowEdges(){
      return this.x + this.r >= width || this.x - this.r <= 0 ||
        this.y + this.r > height || this.y - this.r <=0;
    }
    
  }