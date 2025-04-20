export class Pocket {
  /**
   *
   * @param {CanvasRenderingContext2D} ctx
   * @param {Insect[]} insects
   */
  constructor(canvas, insects, rect) {
    this.canvas = canvas
    this.ctx = this.canvas.getContext('2d', { alpha: false })
    this.insects = insects.map((Insect) => new Insect(0, 0, this.ctx, 'antiquewhite'))
    this.x = rect.x
    this.y = rect.y
    this.width = rect.width
    this.height = rect.height
  }

  /**
   * Draws the pocket and its undeployed insects
   */
  draw() {
    // Draw the pocket rectangle
    this.ctx.beginPath()
    this.ctx.rect(this.x, this.y, this.width, this.height)
    this.ctx.strokeStyle = 'black'
    this.ctx.stroke()

    // Calculate spacing for insects
    const padding = 10
    const availableWidth = this.width - padding * 2
    const itemWidth = Math.min(50, availableWidth / this.insects.length)

    // Draw each undeployed insect
    undeployedInsects.forEach((insect, index) => {
      const xPos = this.x + padding + index * itemWidth
      const yPos = this.y + this.height / 2

      insect.draw(xPos, yPos)
    })
  }
}
