public class Main {
    static int area(int lado) {                // quadrado
        return lado * lado;
    }

    static int area(int largura, int altura) { // retângulo
        return largura * altura;
    }

    static double area(double raio) {          // círculo
        return Math.PI * raio * raio;
    }

    public static void main(String[] args) {
        System.out.println("Quadrado 4: " + area(4));
        System.out.println("Retângulo 3x5: " + area(3, 5));
        System.out.printf("Círculo 1,5: %.2f%n", area(1.5));
    }
}
