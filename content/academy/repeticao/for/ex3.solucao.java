import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int base = sc.nextInt();
        int expoente = sc.nextInt();
        long resultado = 1;                  // neutro da multiplicação
        for (int i = 1; i <= expoente; i++) {
            resultado = resultado * base;
        }
        System.out.println(base + "^" + expoente + " = " + resultado);
    }
}
