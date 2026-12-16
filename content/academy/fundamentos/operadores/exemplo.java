public class Main {
    public static void main(String[] args) {
        int a = 17, b = 5;
        System.out.println("a / b = " + (a / b));         // 3: divisão inteira
        System.out.println("a % b = " + (a % b));         // 2: resto
        System.out.println("a / 5.0 = " + (a / 5.0));     // 3.4

        System.out.println("2 + 3 * 4 = " + (2 + 3 * 4));       // 14
        System.out.println("(2 + 3) * 4 = " + ((2 + 3) * 4));   // 20

        int pontos = 10;
        pontos += 5;   // 15
        pontos++;      // 16
        System.out.println("Pontos: " + pontos);

        boolean maior = a > b;
        boolean par = a % 2 == 0;
        System.out.println("a > b e a é par? " + (maior && par));   // false
        System.out.println("a > b ou a é par? " + (maior || par));  // true
    }
}
