import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        double c = Double.parseDouble(sc.nextLine().trim());
        double f = c * 9 / 5 + 32;                        // conta toda em double
        System.out.println("Arredondado: " + Math.round(f)); // inteiro mais próximo
        System.out.println("Truncado: " + (int) f);          // corta as casas
    }
}
